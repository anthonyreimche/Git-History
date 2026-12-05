// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Everything the panel and the shortcut do to the history. Each is one
// person-sized step: it asks first where it can't be undone with a click,
// calls api.git, and says what happened in a notice. A rejected call becomes a
// notice in the person's words (see errors.ts), never a thrown error.

import { commitTitle, countText, recordedWorkspace, shortId } from "./commits";
import { explain, isAuthorNeeded, wasCancelled } from "./errors";
import { nameProblem, refNameFrom } from "./names";
import { ask, askName } from "./prompts";
import { api } from "./rt";
import type { GitAPI, GitCommitInfo, GitConflictPick, GitMergeResult, GitRemoteOptions, GitWriteResult } from "./safelight";
import { COMPARE_REFERENCE, SOURCE, conflictKey, historyStore, type CompareReference } from "./store";

function git(): GitAPI {
  if (!api.git) throw new Error("Git History can't reach the project's history. Check that the extension may use it.");
  return api.git;
}

const say = (message: string, tone: "info" | "success" | "warning" | "error" = "info") => void api.ui.notify({ message, tone, project: true });

export function report(error: unknown): void {
  if (!wasCancelled(error)) say(explain(error), "error");
}

/** Runs one call, counting it as busy while it does. A call that needs the
 *  person's name asks for it once and goes again. A failure is reported and
 *  gives undefined. */
export async function attempt<T>(work: (git: GitAPI) => Promise<T>): Promise<T | undefined> {
  const store = historyStore();
  store.setState((s) => ({ busy: s.busy + 1 }));
  try {
    try {
      return await work(git());
    } catch (error) {
      if (!isAuthorNeeded(error)) throw error;
      const name = await askName();
      if (!name) return undefined;
      api.appSettings.update({ personName: name });
      return await work(git());
    }
  } catch (error) {
    report(error);
    return undefined;
  } finally {
    store.setState((s) => ({ busy: s.busy - 1 }));
  }
}

/** Runs a call that gives nothing back: whether it went through. */
const done = async (work: (git: GitAPI) => Promise<void>): Promise<boolean> =>
  (await attempt(async (g) => {
    await work(g);
    return true;
  })) === true;

const confirm = (title: string, message: string, confirmLabel: string, danger = false) =>
  api.ui.confirmDialog({ title, message, confirmLabel, variant: danger ? "danger" : "default" });

const photoName = (id: string): string => api.stores.useCatalogStore.getState().photos.find((p) => p.id === id)?.filename ?? id;

export async function startHistory(): Promise<void> {
  const first = await attempt((g) => g.init());
  if (first) say("History started: every photo's settings are saved in its first commit.", "success");
}

/** Commit the catalogue now. Resolves to what happened, for the caller to clear its field. */
export async function commitNow(message: string): Promise<"committed" | "unchanged" | "failed"> {
  const text = message.trim();
  const commit = await attempt((g) => g.commit(text || undefined));
  if (commit === undefined) return "failed";
  if (commit === null) {
    say("Nothing has changed since the last commit.");
    return "unchanged";
  }
  say(`Committed “${commitTitle(commit)}”.`, "success");
  return "committed";
}

/** The shortcut's dialogue: ask for a message, then commit. */
export async function commitWithMessage(): Promise<void> {
  const status = await attempt((g) => g.status());
  if (!status) return;
  if (status.readOnly) return say(explain(Object.assign(new Error(), { code: status.readOnly })), "warning");
  if (!status.initialized) return say("This project has no history yet. Open the Git History panel to start one.", "warning");
  const values = await ask({
    title: "Commit to history",
    confirm: "Commit",
    fields: [{ label: "Message", placeholder: "What this version is, such as “Warmer, softer skin”" }],
  });
  if (values) await commitNow(values[0]);
}

function summarize(result: GitWriteResult): string {
  if (result.restored.length === 0 && !result.leftOut.length && !result.notInCatalogue.length && !result.notInCommit.length) return "Nothing changed here.";
  const parts = [`${countText(result.restored.length, "photo")} restored`];
  if (result.leftOut.length) parts.push(`${countText(result.leftOut.length, "extension data file")} left as they are`);
  if (result.notInCatalogue.length) parts.push(`${countText(result.notInCatalogue.length, "photo")} in the commit aren't in this project and were left`);
  if (result.notInCommit.length) parts.push(`${countText(result.notInCommit.length, "photo")} weren't in the commit and were left as they are`);
  return parts.join("; ") + ".";
}

export async function checkout(commit: GitCommitInfo, scope: "all" | "selected"): Promise<void> {
  const ids = scope === "selected" ? api.catalog.targetIds() : undefined;
  if (ids && ids.length === 0) return say("Select photos in the grid, or open one in Develop, first.", "warning");
  const found = await attempt(async (g) => ({ status: await g.status(), workspace: await g.readWorkspace(commit.oid) }));
  if (!found) return;
  const title = commitTitle(commit);
  const saved = found.status.changedPhotos > 0 ? ` Your ${countText(found.status.changedPhotos, "changed photo")} ${found.status.changedPhotos === 1 ? "is" : "are"} saved to the history first, so nothing is lost.` : "";
  const versions = scope === "all" && recordedWorkspace(found.workspace) ? " Extensions use the versions this commit was made with, if your workspace keeps them." : "";
  const what = ids ? `${countText(ids.length, "selected photo")} ${ids.length === 1 ? "goes" : "go"} back to how “${title}” ${ids.length === 1 ? "had it" : "had them"}.` : `Every photo goes back to how “${title}” had it.`;
  if (!(await confirm("Check out this commit?", what + saved + versions, "Check out"))) return;
  const result = await attempt((g) => g.checkout({ ref: commit.oid, photoIds: ids }));
  if (result) say(summarize(result), "success");
}

export async function branchFrom(commit: GitCommitInfo): Promise<void> {
  const existing = await attempt(async (g) => (await g.branches.list()).map((b) => b.name));
  if (!existing) return;
  const typed = await ask({
    title: "Branch from here",
    confirm: "Create and switch",
    fields: [{ label: "Branch name", placeholder: "Warm look", required: true, title: "Spaces become dashes" }],
    validate: ([name]) => nameProblem(name, existing),
  });
  if (!typed) return;
  const values = [refNameFrom(typed[0])];
  let made = false;
  const result = await attempt(async (g) => {
    await g.branches.create(values[0], commit.oid);
    made = true;
    return g.branches.switch(values[0]);
  });
  if (!result && made) {
    await attempt((g) => g.branches.remove(values[0]));
    return;
  }
  if (result) say(`On “${values[0]}” now. ${summarize(result)}`, "success");
}

export async function renameBranch(from: string, typed: string): Promise<void> {
  const to = refNameFrom(typed);
  if (!to || to === from) return;
  if (await done((g) => g.branches.rename(from, to))) say(`Renamed “${from}” to “${to}”.`, "success");
}

export async function switchBranch(name: string): Promise<void> {
  const status = await attempt((g) => g.status());
  if (!status) return;
  if (status.changedPhotos > 0) {
    const from = status.branch ? `“${status.branch}”` : "the branch you are on";
    const message = `Photos change to how “${name}” has them. Your ${countText(status.changedPhotos, "changed photo")} ${status.changedPhotos === 1 ? "is" : "are"} saved to ${from} first, so nothing is lost.`;
    if (!(await confirm("Switch branch?", message, "Switch"))) return;
  }
  const result = await attempt((g) => g.branches.switch(name));
  if (!result) return;
  const first = result.savedFirst ? " Your changes were saved to the branch you left first." : "";
  say(`On “${name}” now. ${summarize(result)}${first}`, "success");
}

export async function removeBranch(name: string): Promise<void> {
  if (!(await confirm("Throw this branch away?", `“${name}” and the looks only it has are removed from the history. Commits another branch or tag holds stay.`, "Throw away", true))) return;
  if (await done((g) => g.branches.remove(name))) say(`Removed “${name}”.`, "success");
}

function reportMerge(result: GitMergeResult, into: string): void {
  historyStore().setState({ conflicts: result.conflicts, choices: {} });
  if (result.kind === "up-to-date") return say("Already up to date: there was nothing to bring in.");
  if (result.conflicts.length > 0)
    return say(`Merged into “${into}”. ${countText(result.conflicts.length, "setting")} changed on both sides: the newer change was kept. Review them in the panel.`, "warning");
  say(`Merged into “${into}”. ${summarize(result)}`, "success");
}

export async function mergeBranch(name: string, into: string): Promise<void> {
  if (!(await confirm("Merge this branch?", `“${name}” is brought into “${into}”, setting by setting. Where both changed the same setting, the newer change is kept and listed for you to review.`, "Merge"))) return;
  const result = await attempt((g) => g.merge(name));
  if (result) reportMerge(result, into);
}

export async function applyChoices(): Promise<void> {
  const { conflicts, choices } = historyStore().getState();
  const picks: GitConflictPick[] = conflicts
    .filter((c) => (choices[conflictKey(c)] ?? c.picked) !== c.picked)
    .map((c) => ({ photoId: c.photoId, setting: c.setting, take: choices[conflictKey(c)] }));
  if (picks.length === 0) return dismissConflicts();
  const result = await attempt((g) => g.resolve(picks));
  if (result) {
    say(`Your choices are committed. ${summarize(result)}`, "success");
    dismissConflicts();
  }
}

export const dismissConflicts = (): void => historyStore().setState({ conflicts: [], choices: {} });

export function chooseSide(photoId: string, setting: string, take: "ours" | "theirs"): void {
  historyStore().setState((s) => ({ choices: { ...s.choices, [conflictKey({ photoId, setting })]: take } }));
}

export async function createTag(commit: GitCommitInfo): Promise<void> {
  const existing = await attempt(async (g) => (await g.tags.list()).map((t) => t.name));
  if (!existing) return;
  const values = await ask({
    title: "Tag this commit",
    confirm: "Tag",
    fields: [
      { label: "Tag name", placeholder: "Sent to client", required: true, title: "Spaces become dashes. What you type is kept as the tag's label" },
      { label: "Note", placeholder: "Optional", title: "What this version was for" },
    ],
    validate: ([name]) => nameProblem(name, existing),
  });
  if (!values) return;
  const [typed, note] = values;
  const name = refNameFrom(typed);
  const message = note || (name !== typed ? typed : undefined);
  if (await done((g) => g.tags.create(name, { ref: commit.oid, message }))) say(`Tagged “${typed}”.`, "success");
}

export async function removeTag(name: string): Promise<void> {
  if (!(await confirm("Remove this tag?", `“${name}” is removed. The commit it marked stays in the history.`, "Remove", true))) return;
  if (await done((g) => g.tags.remove(name))) say(`Removed the tag “${name}”.`, "success");
}

export async function addRemote(name: string, url: string): Promise<boolean> {
  const added = await done((g) => g.remotes.add(name.trim(), url.trim()));
  if (added) say(`Added the remote “${name.trim()}”.`, "success");
  return added;
}

export async function removeRemote(name: string): Promise<void> {
  if (!(await confirm("Remove this remote?", `“${name}” is forgotten here. Nothing on the remote itself changes.`, "Remove", true))) return;
  if (await done((g) => g.remotes.remove(name))) say(`Removed the remote “${name}”.`, "success");
}

/** Runs a remote call under a notice that follows its progress. */
async function withProgress<T>(label: string, work: (g: GitAPI, options: GitRemoteOptions) => Promise<T>): Promise<{ value: T } | undefined> {
  const notice = api.ui.notify({ message: label, progress: 0, project: true });
  try {
    return await attempt(async (g) => ({
      value: await work(g, {
        onProgress: ({ phase, loaded, total }) =>
          notice.update({ message: `${label} (${phase})`, progress: total ? Math.min(1, loaded / total) : null }),
      }),
    }));
  } finally {
    notice.close();
  }
}

export async function fetchRemote(name: string): Promise<void> {
  const label = `Fetching from “${name}”`;
  if (await withProgress(label, (g, o) => g.remotes.fetch(name, o))) say(`Fetched from “${name}”.`, "success");
}

export async function pushRemote(name: string, branch: string | null): Promise<void> {
  const label = `Pushing to “${name}”`;
  if (await withProgress(label, (g, o) => g.remotes.push(name, { ...o, branch: branch ?? undefined })))
    say(`Pushed to “${name}”.`, "success");
}

export async function pullRemote(name: string, into: string | null): Promise<void> {
  const branch = into ?? "this branch";
  if (!(await confirm("Pull from this remote?", `What “${name}” has is fetched and merged into “${branch}”, setting by setting. Where both changed the same setting, the newer change is kept and listed for you to review.`, "Pull"))) return;
  const result = await withProgress(`Pulling from “${name}”`, (g, o) => g.remotes.pull(name, o));
  if (result) reportMerge(result.value, into ?? "this branch");
}

/** Filter the grid to the photos that differ from `commit`, or let it go again. */
export async function toggleChangedSince(commit: GitCommitInfo): Promise<void> {
  const store = historyStore();
  if (store.getState().since?.oid === commit.oid) return clearSince();
  const ids = await attempt((g) => g.changedSince(commit.oid));
  if (!ids) return;
  store.setState({ since: { oid: commit.oid, title: commitTitle(commit) }, changed: new Set(ids) });
  if (ids.length === 0) say(`No photo differs from “${commitTitle(commit)}”.`);
}

export const clearSince = (): void => historyStore().setState({ since: null, changed: new Set() });

/** Work out the photos that differ again, for the edits made since. */
export async function refreshSince(): Promise<void> {
  const store = historyStore();
  const since = store.getState().since;
  if (!since) return;
  try {
    const ids = await git().changedSince(since.oid);
    if (store.getState().since?.oid === since.oid) store.setState({ changed: new Set(ids) });
  } catch {
    // A background read never speaks: the history may be closing with its project.
    clearSince();
  }
}

/** The commit this window set as the compare reference for the open photo. */
let setHere: { photoId: string; oid: string } | null = null;

const isOurs = (reference: CompareReference | null, photoId: string, oid?: string): boolean =>
  !!reference && reference.source === SOURCE && reference.photoId === photoId && (oid === undefined || reference.id === oid);

export function comparedCommit(reference: CompareReference | null, photoId: string | null): string | null {
  return reference && photoId && isOurs(reference, photoId) ? reference.id : null;
}

/** Show a commit's version of the open photo as Image Comparison's Before, or stop. */
export async function toggleCompare(commit: GitCommitInfo): Promise<void> {
  const photoId = api.stores.useDevelopStore.getState().photoId;
  if (!photoId) return say("Open a photo in Develop to compare it with a commit.", "warning");
  if (!historyStore().getState().canCompare) return say("Install Image Comparison to compare a photo with a commit.", "warning");
  if (isOurs(historyStore().getState().reference, photoId, commit.oid)) return clearOwnReference();
  const photo = await attempt((g) => g.readPhoto(commit.oid, photoId));
  if (photo === undefined || api.stores.useDevelopStore.getState().photoId !== photoId) return;
  if (!photo?.edit) return say("That commit holds no edit of this photo to compare with.", "info");
  const { params, paramBag } = photo.edit;
  const label = `${commitTitle(commit)} (${shortId(commit.oid)})`;
  const result = api.variables.update<CompareReference | null>(COMPARE_REFERENCE, () => ({ photoId, source: SOURCE, id: commit.oid, label, params, paramBag }));
  if (result.ok) setHere = { photoId, oid: commit.oid };
  else say("Image Comparison couldn't take that version. Try again.", "warning");
}

export function clearOwnReference(): void {
  const mine = setHere;
  if (!mine) return;
  setHere = null;
  api.variables.update<CompareReference | null>(COMPARE_REFERENCE, (current) => (isOurs(current, mine.photoId, mine.oid) ? null : current));
}

export { photoName };
