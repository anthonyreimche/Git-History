// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Everything the panel and the shortcut do to the history. Each is one
// person-sized step: it asks first where it can't be undone with a click,
// calls api.git, and says what happened in a notice. A rejected call becomes a
// notice in the person's words (see errors.ts), never a thrown error.

import { commitTitle, recordedWorkspace, shortId } from "./commits";
import { explain, isAuthorNeeded, wasCancelled } from "./errors";
import { nameProblem, refNameFrom } from "./names";
import { ask, askName } from "./prompts";
import { api } from "./rt";
import type { GitAPI, GitCommitInfo, GitConflictPick, GitMergeResult, GitRemoteOptions, GitWriteResult } from "./safelight";
import { COMPARE_REFERENCE, SOURCE, conflictKey, historyStore, type CompareReference } from "./store";
import { sentences, type Translate } from "./text";

/** The extension's words in the language in use now. */
const t: Translate = (key, values) => api.i18n.t(key, values);

/** Sentences as one notice or message, in the language in use. */
const paragraph = (...parts: string[]): string => sentences(parts, api.i18n.language());

function git(): GitAPI {
  if (!api.git) throw new Error(t("Git History can't reach the project's history. Check that the extension may use it."));
  return api.git;
}

const say = (message: string, tone: "info" | "success" | "warning" | "error" = "info") => void api.ui.notify({ message, tone, project: true });

export function report(error: unknown): void {
  if (!wasCancelled(error)) say(explain(error, t), "error");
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
  api.ui.confirmDialog({ title: t(title), message, confirmLabel: t(confirmLabel), variant: danger ? "danger" : "default" });

const photoName = (id: string): string => api.stores.useCatalogStore.getState().photos.find((p) => p.id === id)?.filename ?? id;

export async function startHistory(): Promise<void> {
  const first = await attempt((g) => g.init());
  if (first) say(t("History started: every photo's settings are saved in its first commit."), "success");
}

/** Commit the catalogue now. Resolves to what happened, for the caller to clear its field. */
export async function commitNow(message: string): Promise<"committed" | "unchanged" | "failed"> {
  const text = message.trim();
  const commit = await attempt((g) => g.commit(text || undefined));
  if (commit === undefined) return "failed";
  if (commit === null) {
    say(t("Nothing has changed since the last commit."));
    return "unchanged";
  }
  say(t("Committed “{title}”.", { title: commitTitle(commit) }), "success");
  return "committed";
}

/** The shortcut's dialogue: ask for a message, then commit. */
export async function commitWithMessage(): Promise<void> {
  const status = await attempt((g) => g.status());
  if (!status) return;
  if (status.readOnly) return say(explain(Object.assign(new Error(), { code: status.readOnly }), t), "warning");
  if (!status.initialized) return say(t("This project has no history yet. Open the Git History panel to start one."), "warning");
  const values = await ask({
    title: t("Commit to history"),
    confirm: t("Commit"),
    fields: [{ label: t("Message"), placeholder: t("What this version is, such as “Warmer, softer skin”") }],
  });
  if (values) await commitNow(values[0]);
}

function summarize(result: GitWriteResult): string {
  if (result.restored.length === 0 && !result.leftOut.length && !result.notInCatalogue.length && !result.notInCommit.length) return t("Nothing changed here.");
  return paragraph(
    t("{count} photos restored.", { count: result.restored.length }),
    result.leftOut.length ? t("{count} extension data files left as they are.", { count: result.leftOut.length }) : "",
    result.notInCatalogue.length ? t("{count} photos in the commit aren't in this project and were left.", { count: result.notInCatalogue.length }) : "",
    result.notInCommit.length ? t("{count} photos weren't in the commit and were left as they are.", { count: result.notInCommit.length }) : "",
  );
}

export async function checkout(commit: GitCommitInfo, scope: "all" | "selected"): Promise<void> {
  const ids = scope === "selected" ? api.catalog.targetIds() : undefined;
  if (ids && ids.length === 0) return say(t("Select photos in the grid, or open one in Develop, first."), "warning");
  const found = await attempt(async (g) => ({ status: await g.status(), workspace: await g.readWorkspace(commit.oid) }));
  if (!found) return;
  const title = commitTitle(commit);
  const changed = found.status.changedPhotos;
  const message = paragraph(
    ids ? t("{count} selected photos go back to how “{title}” had them.", { count: ids.length, title }) : t("Every photo goes back to how “{title}” had it.", { title }),
    changed > 0 ? t("Your {count} changed photos are saved to the history first, so nothing is lost.", { count: changed }) : "",
    scope === "all" && recordedWorkspace(found.workspace) ? t("Extensions use the versions this commit was made with, if your workspace keeps them.") : "",
  );
  if (!(await confirm("Check out this commit?", message, "Check out"))) return;
  const result = await attempt((g) => g.checkout({ ref: commit.oid, photoIds: ids }));
  if (result) say(summarize(result), "success");
}

export async function branchFrom(commit: GitCommitInfo): Promise<void> {
  const existing = await attempt(async (g) => (await g.branches.list()).map((b) => b.name));
  if (!existing) return;
  const typed = await ask({
    title: t("Branch from here"),
    confirm: t("Create and switch"),
    fields: [{ label: t("Branch name"), placeholder: t("Warm look"), required: true, title: t("Spaces become dashes") }],
    validate: ([name]) => nameProblem(name, existing, t),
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
  if (result) say(paragraph(t("On “{name}” now.", { name: values[0] }), summarize(result)), "success");
}

export async function renameBranch(from: string, typed: string): Promise<void> {
  const to = refNameFrom(typed);
  if (!to || to === from) return;
  if (await done((g) => g.branches.rename(from, to))) say(t("Renamed “{from}” to “{to}”.", { from, to }), "success");
}

export async function switchBranch(name: string): Promise<void> {
  const status = await attempt((g) => g.status());
  if (!status) return;
  if (status.changedPhotos > 0) {
    const count = status.changedPhotos;
    const message = paragraph(
      t("Photos change to how “{name}” has them.", { name }),
      status.branch
        ? t("Your {count} changed photos are saved to “{branch}” first, so nothing is lost.", { count, branch: status.branch })
        : t("Your {count} changed photos are saved to the branch you are on first, so nothing is lost.", { count }),
    );
    if (!(await confirm("Switch branch?", message, "Switch"))) return;
  }
  const result = await attempt((g) => g.branches.switch(name));
  if (!result) return;
  const first = result.savedFirst ? t("Your changes were saved to the branch you left first.") : "";
  say(paragraph(t("On “{name}” now.", { name }), summarize(result), first), "success");
}

export async function removeBranch(name: string): Promise<void> {
  const message = t("“{name}” and the looks only it has are removed from the history. Commits another branch or tag holds stay.", { name });
  if (!(await confirm("Throw this branch away?", message, "Throw away", true))) return;
  if (await done((g) => g.branches.remove(name))) say(t("Removed “{name}”.", { name }), "success");
}

function reportMerge(result: GitMergeResult, into: string): void {
  historyStore().setState({ conflicts: result.conflicts, choices: {} });
  if (result.kind === "up-to-date") return say(t("Already up to date: there was nothing to bring in."));
  if (result.conflicts.length > 0) {
    const count = result.conflicts.length;
    return say(t("Merged into “{into}”. {count} settings changed on both sides: the newer change was kept. Review them in the panel.", { into, count }), "warning");
  }
  say(paragraph(t("Merged into “{into}”.", { into }), summarize(result)), "success");
}

export async function mergeBranch(name: string, into: string): Promise<void> {
  const message = t("“{name}” is brought into “{into}”, setting by setting. Where both changed the same setting, the newer change is kept and listed for you to review.", { name, into });
  if (!(await confirm("Merge this branch?", message, "Merge"))) return;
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
    say(paragraph(t("Your choices are committed."), summarize(result)), "success");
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
    title: t("Tag this commit"),
    confirm: t("Tag"),
    fields: [
      { label: t("Tag name"), placeholder: t("Sent to client"), required: true, title: t("Spaces become dashes. What you type is kept as the tag's label") },
      { label: t("Note"), placeholder: t("Optional"), title: t("What this version was for") },
    ],
    validate: ([name]) => nameProblem(name, existing, t),
  });
  if (!values) return;
  const [typed, note] = values;
  const name = refNameFrom(typed);
  const message = note || (name !== typed ? typed : undefined);
  if (await done((g) => g.tags.create(name, { ref: commit.oid, message }))) say(t("Tagged “{name}”.", { name: typed }), "success");
}

export async function removeTag(name: string): Promise<void> {
  if (!(await confirm("Remove this tag?", t("“{name}” is removed. The commit it marked stays in the history.", { name }), "Remove", true))) return;
  if (await done((g) => g.tags.remove(name))) say(t("Removed the tag “{name}”.", { name }), "success");
}

export async function addRemote(name: string, url: string): Promise<boolean> {
  const added = await done((g) => g.remotes.add(name.trim(), url.trim()));
  if (added) say(t("Added the remote “{name}”.", { name: name.trim() }), "success");
  return added;
}

export async function removeRemote(name: string): Promise<void> {
  if (!(await confirm("Remove this remote?", t("“{name}” is forgotten here. Nothing on the remote itself changes.", { name }), "Remove", true))) return;
  if (await done((g) => g.remotes.remove(name))) say(t("Removed the remote “{name}”.", { name }), "success");
}

/** Runs a remote call under a notice that follows its progress. */
async function withProgress<T>(label: string, work: (g: GitAPI, options: GitRemoteOptions) => Promise<T>): Promise<{ value: T } | undefined> {
  const notice = api.ui.notify({ message: label, progress: 0, project: true });
  try {
    return await attempt(async (g) => ({
      value: await work(g, {
        onProgress: ({ phase, loaded, total }) =>
          notice.update({ message: t("{action} ({phase})", { action: label, phase }), progress: total ? Math.min(1, loaded / total) : null }),
      }),
    }));
  } finally {
    notice.close();
  }
}

export async function fetchRemote(name: string): Promise<void> {
  const label = t("Fetching from “{name}”", { name });
  if (await withProgress(label, (g, o) => g.remotes.fetch(name, o))) say(t("Fetched from “{name}”.", { name }), "success");
}

export async function pushRemote(name: string, branch: string | null): Promise<void> {
  const label = t("Pushing to “{name}”", { name });
  if (await withProgress(label, (g, o) => g.remotes.push(name, { ...o, branch: branch ?? undefined })))
    say(t("Pushed to “{name}”.", { name }), "success");
}

export async function pullRemote(name: string, into: string | null): Promise<void> {
  const branch = into ?? t("this branch");
  const message = t("What “{name}” has is fetched and merged into “{into}”, setting by setting. Where both changed the same setting, the newer change is kept and listed for you to review.", { name, into: branch });
  if (!(await confirm("Pull from this remote?", message, "Pull"))) return;
  const result = await withProgress(t("Pulling from “{name}”", { name }), (g, o) => g.remotes.pull(name, o));
  if (result) reportMerge(result.value, branch);
}

/** Filter the grid to the photos that differ from `commit`, or let it go again. */
export async function toggleChangedSince(commit: GitCommitInfo): Promise<void> {
  const store = historyStore();
  if (store.getState().since?.oid === commit.oid) return clearSince();
  const ids = await attempt((g) => g.changedSince(commit.oid));
  if (!ids) return;
  store.setState({ since: { oid: commit.oid, title: commitTitle(commit) }, changed: new Set(ids) });
  if (ids.length === 0) say(t("No photo differs from “{title}”.", { title: commitTitle(commit) }));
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
  if (!photoId) return say(t("Open a photo in Develop to compare it with a commit."), "warning");
  if (!historyStore().getState().canCompare) return say(t("Install Image Comparison to compare a photo with a commit."), "warning");
  if (isOurs(historyStore().getState().reference, photoId, commit.oid)) return clearOwnReference();
  const photo = await attempt((g) => g.readPhoto(commit.oid, photoId));
  if (photo === undefined || api.stores.useDevelopStore.getState().photoId !== photoId) return;
  if (!photo?.edit) return say(t("That commit holds no edit of this photo to compare with."), "info");
  const { params, paramBag } = photo.edit;
  const label = `${commitTitle(commit)} (${shortId(commit.oid)})`;
  const result = api.variables.update<CompareReference | null>(COMPARE_REFERENCE, () => ({ photoId, source: SOURCE, id: commit.oid, label, params, paramBag }));
  if (result.ok) setHere = { photoId, oid: commit.oid };
  else say(t("Image Comparison couldn't take that version. Try again."), "warning");
}

export function clearOwnReference(): void {
  const mine = setHere;
  if (!mine) return;
  setHere = null;
  api.variables.update<CompareReference | null>(COMPARE_REFERENCE, (current) => (isOurs(current, mine.photoId, mine.oid) ? null : current));
}

export { photoName };
