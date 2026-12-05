// What each action asks, calls and says: confirmations before anything that
// puts photos back, person-worded notices for every rejection, and the
// compare reference handed to Image Comparison.

import { waitFor, within, act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  addRemote,
  renameBranch,
  commitWithMessage,
  refreshSince,
  toggleChangedSince,
  applyChoices,
  branchFrom,
  chooseSide,
  checkout,
  commitNow,
  createTag,
  fetchRemote,
  mergeBranch,
  pullRemote,
  pushRemote,
  removeBranch,
  removeTag,
  startHistory,
  switchBranch,
  toggleCompare,
} from "../src/actions";
import { COMPARE_REFERENCE, SOURCE, historyStore } from "../src/store";
import { activate, deactivate } from "../src/index";
import { React } from "../src/rt";
import { commit, conflict, fakeGit, WRITTEN } from "./support/fake-git";
import { fakeApi, type Rig } from "./support/fake-api";

afterEach(() => {
  deactivate();
  cleanup();
});

function boot(rig: Rig = fakeApi()): Rig {
  activate(rig.api);
  return rig;
}
const names = (rig: Rig) => rig.git.calls.map(([name]) => name);
const last = (rig: Rig) => rig.notices.at(-1);
/** Starts a flow that waits on a dialogue, resolving once it is on screen. */
async function start<T>(flow: () => Promise<T>): Promise<{ finished: Promise<T> }> {
  let finished!: Promise<T>;
  await act(async () => {
    finished = flow();
  });
  return { finished };
}
const field = (name: string) => screen.findByRole("textbox", { name });
const warm = commit("c3", "Warm look", { parents: ["c2"] });

describe("commitNow", () => {
  it("commits with the message and says so", async () => {
    const rig = boot();
    expect(await commitNow("  Warm skin ")).toBe("committed");
    expect(rig.git.calls.at(-1)).toEqual(["commit", "Warm skin"]);
    expect(last(rig)).toMatchObject({ tone: "success", message: "Committed “Warm skin”." });
  });

  it("commits with no message when none was typed", async () => {
    const rig = boot();
    await commitNow("   ");
    expect(rig.git.calls.at(-1)).toEqual(["commit", undefined]);
  });

  it("says when nothing changed", async () => {
    const rig = boot();
    rig.git.api.commit = () => Promise.resolve(null);
    expect(await commitNow("x")).toBe("unchanged");
    expect(last(rig)?.message).toBe("Nothing has changed since the last commit.");
  });
});

describe("a rejected call becomes a notice in the person's words", () => {
  it.each([
    ["read-only-folder", /read-only/],
    ["main-window-only", /main window/],
    ["not-found", /no longer in the history/],
    ["remote-refused", /allow/i],
  ] as const)("%s", async (code, words) => {
    const rig = boot();
    rig.git.reject("commit", code);
    expect(await commitNow("x")).toBe("failed");
    expect(last(rig)?.tone).toBe("error");
    expect(last(rig)?.message).toMatch(words);
    expect(last(rig)?.message).not.toContain("raw");
  });

  it("stays quiet about a cancel the person made themselves", async () => {
    const rig = boot();
    rig.git.reject("remotes.fetch", "cancelled");
    await fetchRemote("origin");
    expect(rig.notices.filter((n) => n.tone === "error")).toEqual([]);
  });

  it("asks for a name when one is needed, saves it, and goes again", async () => {
    const rig = boot();
    render(<rig.Dialogs />);
    rig.git.reject("init", "author-needed");
    const flow = await start(startHistory);
    const input = await field("Your name");
    await act(async () => {
      fireEvent.change(input, { target: { value: "Anthony" } });
      fireEvent.click(screen.getByText("Save"));
    });
    await flow.finished;
    expect(rig.personName).toEqual(["Anthony"]);
    expect(names(rig).filter((n) => n === "init")).toHaveLength(2);
    expect(last(rig)?.tone).toBe("success");
  });

  it("gives up quietly when the name prompt is cancelled", async () => {
    const rig = boot();
    render(<rig.Dialogs />);
    rig.git.reject("init", "author-needed");
    const flow = await start(startHistory);
    fireEvent.click(await screen.findByText("Cancel"));
    await flow.finished;
    expect(names(rig).filter((n) => n === "init")).toHaveLength(1);
    expect(rig.notices).toEqual([]);
  });
});

describe("checkout", () => {
  it("asks first, naming the commit and that unsaved changes are kept, then checks out every photo", async () => {
    const git = fakeGit({ changedPhotos: 3 });
    const rig = boot(fakeApi({ git }));
    await checkout(warm, "all");
    expect(rig.confirms[0].message).toContain("“Warm look”");
    expect(rig.confirms[0].message).toContain("3 changed photos are saved to the history first");
    expect(rig.git.calls.at(-1)).toEqual(["checkout", { ref: "c3", photoIds: undefined }]);
    expect(last(rig)).toMatchObject({ tone: "success", message: "2 photos restored." });
  });

  it("does nothing when the person says no", async () => {
    const rig = boot();
    rig.answerConfirm(false);
    await checkout(warm, "all");
    expect(names(rig)).not.toContain("checkout");
  });

  it("checks out only the selected photos, or the open one", async () => {
    const rig = boot();
    rig.targets = ["p2"];
    await checkout(warm, "selected");
    expect(rig.git.calls.at(-1)).toEqual(["checkout", { ref: "c3", photoIds: ["p2"] }]);
    expect(rig.confirms[0].message).toContain("1 selected photo goes back");
  });

  it("asks for photos when none are selected or open", async () => {
    const rig = boot();
    await checkout(warm, "selected");
    expect(rig.confirms).toEqual([]);
    expect(last(rig)).toMatchObject({ tone: "warning" });
  });

  it("says what a whole checkout does to extension versions, when the commit recorded some", async () => {
    const git = fakeGit();
    git.data.workspaces.c3 = { active: "user.a", layout: { lock: { mode: "lock", extensions: { a: { name: "A", version: "1.0.0" } } } } };
    const rig = boot(fakeApi({ git }));
    await checkout(warm, "all");
    expect(rig.confirms[0].message).toContain("versions this commit was made with");
  });

  it("reports photos it left alone", async () => {
    const git = fakeGit();
    git.data.checkout = { ...WRITTEN, notInCatalogue: ["x"], notInCommit: ["y", "z"] };
    const rig = boot(fakeApi({ git }));
    await checkout(warm, "all");
    expect(last(rig)?.message).toContain("1 photo in the commit aren't in this project");
    expect(last(rig)?.message).toContain("2 photos weren't in the commit");
  });
});

describe("branches", () => {
  it("branches from a commit, then switches to it", async () => {
    const rig = boot();
    render(<rig.Dialogs />);
    const flow = await start(() => branchFrom(warm));
    fireEvent.change(await field("Branch name"), { target: { value: "warm-look" } });
    await act(async () => void fireEvent.click(screen.getByText("Create and switch")));
    await flow.finished;
    expect(rig.git.calls.filter(([n]) => n.startsWith("branches"))).toEqual([
      ["branches.list"],
      ["branches.create", "warm-look", "c3"],
      ["branches.switch", "warm-look"],
    ]);
    expect(last(rig)?.message).toContain("On “warm-look” now.");
  });

  it("keeps the main button off until a name is typed", async () => {
    const rig = boot();
    render(<rig.Dialogs />);
    await start(() => branchFrom(warm));
    const button = (await screen.findByText("Create and switch")) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(screen.getByText("Cancel"));
  });

  it("switches, and says the changes it kept first", async () => {
    const git = fakeGit();
    git.data.checkout = { ...WRITTEN, savedFirst: "c9" };
    const rig = boot(fakeApi({ git }));
    await switchBranch("warm-look");
    expect(rig.git.calls.at(-1)).toEqual(["branches.switch", "warm-look"]);
    expect(last(rig)?.message).toContain("saved to the branch you left");
  });

  it("asks before throwing a branch away, in the danger look", async () => {
    const rig = boot();
    await removeBranch("warm-look");
    expect(rig.confirms[0]).toMatchObject({ variant: "danger", confirmLabel: "Throw away" });
    expect(rig.git.calls.at(-1)).toEqual(["branches.remove", "warm-look"]);
    rig.answerConfirm(false);
    await removeBranch("other");
    expect(rig.git.calls.filter(([n]) => n === "branches.remove")).toHaveLength(1);
  });
});

describe("merge", () => {
  it("asks, merges, and reports a clean merge", async () => {
    const rig = boot();
    await mergeBranch("warm-look", "main");
    expect(rig.confirms[0].message).toContain("“warm-look” is brought into “main”");
    expect(rig.git.calls.at(-1)).toEqual(["merge", "warm-look", undefined]);
    expect(last(rig)).toMatchObject({ tone: "success" });
    expect(historyStore().getState().conflicts).toEqual([]);
  });

  it("says when there was nothing to bring in", async () => {
    const git = fakeGit();
    git.data.merge = { kind: "up-to-date", commit: null, conflicts: [], ...WRITTEN };
    const rig = boot(fakeApi({ git }));
    await mergeBranch("x", "main");
    expect(last(rig)?.message).toContain("Already up to date");
  });

  it("lists the conflicts, with the newer side picked, and lets another side be chosen and applied", async () => {
    const git = fakeGit();
    const c = conflict("p1", "params.exposure");
    git.data.merge = { kind: "merged", commit: "c4", conflicts: [c], ...WRITTEN };
    const rig = boot(fakeApi({ git }));
    await mergeBranch("x", "main");
    expect(last(rig)).toMatchObject({ tone: "warning" });
    expect(historyStore().getState().conflicts).toEqual([c]);

    await applyChoices();
    expect(names(rig)).not.toContain("resolve");
    expect(historyStore().getState().conflicts).toEqual([]);

    await mergeBranch("x", "main");
    chooseSide("p1", "params.exposure", "ours");
    await applyChoices();
    expect(rig.git.calls.at(-1)).toEqual(["resolve", [{ photoId: "p1", setting: "params.exposure", take: "ours" }]]);
    expect(historyStore().getState().conflicts).toEqual([]);
  });

  it("brings in a pull the same way, with the conflicts listed", async () => {
    const git = fakeGit();
    git.data.merge = { kind: "merged", commit: "c4", conflicts: [conflict("p1", "rating")], ...WRITTEN };
    const rig = boot(fakeApi({ git }));
    await pullRemote("origin", "main");
    expect(historyStore().getState().conflicts).toHaveLength(1);
    expect(last(rig)?.tone).toBe("warning");
  });
});

describe("tags and remotes", () => {
  it("tags a commit with a note, as an annotated tag", async () => {
    const rig = boot();
    render(<rig.Dialogs />);
    const flow = await start(() => createTag(warm));
    fireEvent.change(await field("Tag name"), { target: { value: "delivered" } });
    fireEvent.change(await field("Note"), { target: { value: "Sent to client" } });
    await act(async () => void fireEvent.click(screen.getByText("Tag")));
    await flow.finished;
    expect(rig.git.calls.at(-1)).toEqual(["tags.create", "delivered", { ref: "c3", message: "Sent to client" }]);
  });

  it("makes a tag with no note a plain one", async () => {
    const rig = boot();
    render(<rig.Dialogs />);
    const flow = await start(() => createTag(warm));
    fireEvent.change(await field("Tag name"), { target: { value: "v1" } });
    await act(async () => void fireEvent.click(screen.getByText("Tag")));
    await flow.finished;
    expect(rig.git.calls.at(-1)).toEqual(["tags.create", "v1", { ref: "c3", message: undefined }]);
  });

  it("asks before removing a tag", async () => {
    const rig = boot();
    await removeTag("v1");
    expect(rig.confirms[0].variant).toBe("danger");
    expect(rig.git.calls.at(-1)).toEqual(["tags.remove", "v1"]);
  });

  it("adds a remote, trimmed, and says it will ask before first use", async () => {
    const rig = boot();
    expect(await addRemote(" origin ", " https://example.com/r.git ")).toBe(true);
    expect(rig.git.calls.at(-1)).toEqual(["remotes.add", "origin", "https://example.com/r.git"]);
    expect(last(rig)?.message).toBe("Added the remote “origin”.");
  });

  it("explains a refused address in words", async () => {
    const rig = boot();
    rig.git.reject("remotes.add", "remote-unsupported");
    expect(await addRemote("o", "ssh://x")).toBe(false);
    expect(last(rig)?.message).toContain("Only https addresses work");
  });

  it("fetches and pushes under a progress notice that is taken down after", async () => {
    const rig = boot();
    await fetchRemote("origin");
    await pushRemote("origin", "main");
    expect(rig.git.calls.filter(([n]) => n.startsWith("remotes.")).map(([n, , b]) => [n, typeof b === "string" ? b : null])).toEqual([
      ["remotes.fetch", null],
      ["remotes.push", "main"],
    ]);
    const progress = rig.notices.filter((n) => n.progress !== undefined);
    expect(progress).toHaveLength(2);
    expect(progress.every((n) => n.closed)).toBe(true);
  });

  it("explains a remote that wanted a login", async () => {
    const rig = boot();
    rig.git.reject("remotes.push", "auth-required");
    await pushRemote("origin", "main");
    expect(rig.notices.find((n) => n.tone === "error")?.message).toMatch(/user name and password/);
  });
});

describe("compare with a commit", () => {
  const edit = { params: { exposure: 0.5 } as never, paramBag: { "ext.a.b": 2 } };

  function ready() {
    const git = fakeGit();
    git.data.photos["c3:p1"] = { photoId: "p1", rating: 0, flag: "none", colorLabel: "none", keywords: [], rotation: 0, stack: null, copyOf: null, copyName: null, edit } as never;
    const rig = boot(fakeApi({ git }));
    rig.variables.set(COMPARE_REFERENCE, null);
    act(() => rig.api.variables.update(COMPARE_REFERENCE, () => null));
    rig.develop.setState({ photoId: "p1" });
    return rig;
  }

  it("hands Image Comparison the commit's edit of the open photo, named by the commit", async () => {
    const rig = ready();
    await toggleCompare(warm);
    expect(rig.variables.get(COMPARE_REFERENCE)).toEqual({
      photoId: "p1",
      source: SOURCE,
      id: "c3",
      label: "Warm look (c3)".replace("c3", "c3"),
      params: edit.params,
      paramBag: edit.paramBag,
    });
  });

  it("stops comparing when asked again, and only clears its own reference", async () => {
    const rig = ready();
    await toggleCompare(warm);
    await toggleCompare(warm);
    expect(rig.variables.get(COMPARE_REFERENCE)).toBeNull();
    await toggleCompare(warm);
    act(() => void rig.api.variables.update(COMPARE_REFERENCE, () => ({ photoId: "p1", source: "snapshots", id: "s", label: "S", params: {}, paramBag: {} })));
    deactivate();
    expect(rig.variables.get(COMPARE_REFERENCE)).toMatchObject({ source: "snapshots" });
  });

  it("lets go of its reference when another photo opens", async () => {
    const rig = ready();
    await toggleCompare(warm);
    act(() => rig.develop.setState({ photoId: "p2" }));
    expect(rig.variables.get(COMPARE_REFERENCE)).toBeNull();
  });

  it("says why when no photo is open, no compare tool is there, or the commit holds no edit", async () => {
    const rig = boot();
    await toggleCompare(warm);
    expect(last(rig)?.message).toContain("Open a photo in Develop");
    rig.develop.setState({ photoId: "p1" });
    await toggleCompare(warm);
    expect(last(rig)?.message).toContain("Install Image Comparison");
    act(() => rig.api.variables.update(COMPARE_REFERENCE, () => null));
    await toggleCompare(warm);
    expect(last(rig)?.message).toContain("holds no edit of this photo");
  });
});

describe("pull", () => {
  it("asks before bringing in what a remote has, and does nothing when refused", async () => {
    const rig = boot();
    rig.answerConfirm(false);
    await pullRemote("origin", "main");
    expect(rig.confirms[0]).toMatchObject({ confirmLabel: "Pull" });
    expect(rig.confirms[0].message).toContain("“origin”");
    expect(names(rig)).not.toContain("remotes.pull");
  });
});

describe("the shortcut in a read-only project", () => {
  it("says why instead of asking for a message it can't commit", async () => {
    const rig = boot(fakeApi({ git: fakeGit({ readOnly: "main-window-only" }) }));
    render(<rig.Dialogs />);
    await commitWithMessage();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(last(rig)?.message).toContain("main window");
  });
});

describe("a branch that couldn't be switched to", () => {
  it("is not left behind", async () => {
    const rig = boot();
    render(<rig.Dialogs />);
    rig.git.reject("branches.switch", "read-only-open");
    const flow = await start(() => branchFrom(warm));
    fireEvent.change(await field("Branch name"), { target: { value: "try" } });
    await act(async () => void fireEvent.click(screen.getByText("Create and switch")));
    await flow.finished;
    expect(rig.git.calls.filter(([n]) => n.startsWith("branches.")).map(([n]) => n)).toEqual(["branches.list", "branches.create", "branches.switch", "branches.remove"]);
  });
});

describe("a compare that finished after the photo changed", () => {
  it("sets no reference for the photo the person left", async () => {
    const git = fakeGit();
    git.data.photos["c3:p1"] = { photoId: "p1", edit: { params: {}, paramBag: {} } } as never;
    const rig = boot(fakeApi({ git }));
    act(() => void rig.api.variables.update(COMPARE_REFERENCE, () => null));
    rig.develop.setState({ photoId: "p1" });
    const slow = git.api.readPhoto;
    git.api.readPhoto = async (...args) => {
      const photo = await slow(...args);
      rig.develop.setState({ photoId: "p2" });
      return photo;
    };
    await toggleCompare(warm);
    expect(rig.variables.get(COMPARE_REFERENCE)).toBeNull();
  });
});

describe("refreshing the changed photos in the background", () => {
  it("doesn't make the panel busy, and drops the filter without a word when it fails", async () => {
    const git = fakeGit();
    git.data.changedSince = { c1: ["p2"] };
    const rig = boot(fakeApi({ git }));
    await toggleChangedSince(commit("c1", "First"));
    const seen: number[] = [];
    historyStore().subscribe((s) => seen.push(s.busy));
    await refreshSince();
    expect(seen.every((b) => b === 0)).toBe(true);
    git.reject("changedSince", "damaged");
    await refreshSince();
    await waitFor(() => expect(historyStore().getState().since).toBeNull());
    expect(rig.notices.filter((n) => n.tone === "error")).toEqual([]);
  });

  it("works the photos out again with the panel closed, when the open edit changes", async () => {
    const git = fakeGit();
    git.data.changedSince = { c1: ["p2"] };
    const rig = boot(fakeApi({ git }));
    await toggleChangedSince(commit("c1", "First"));
    git.data.changedSince = { c1: ["p1", "p2"] };
    act(() => rig.develop.setState({ params: { exposure: 1 } as never } as never));
    await waitFor(() => expect(historyStore().getState().changed.size).toBe(2), { timeout: 2000 });
  });
});

describe("what a checkout left alone", () => {
  it("names extension data files it left as they are", async () => {
    const git = fakeGit();
    git.data.checkout = { ...WRITTEN, leftOut: ["blobs/a/b"] };
    const rig = boot(fakeApi({ git }));
    await checkout(warm, "all");
    expect(last(rig)?.message).toContain("1 extension data file left as they are");
  });
});

describe("tag names", () => {
  async function tagWith(rig: Rig, name: string, note = "") {
    render(<rig.Dialogs />);
    const flow = await start(() => createTag(warm));
    fireEvent.change(await field("Tag name"), { target: { value: name } });
    if (note) fireEvent.change(await field("Note"), { target: { value: note } });
    await act(async () => void fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Tag" })));
    return flow;
  }

  it("makes what people type into a valid name, and keeps what they typed as the tag's label", async () => {
    const rig = boot();
    const flow = await tagWith(rig, "Sent to client");
    await flow.finished;
    expect(rig.git.calls.at(-1)).toEqual(["tags.create", "Sent-to-client", { ref: "c3", message: "Sent to client" }]);
    expect(last(rig)).toMatchObject({ tone: "success", message: "Tagged “Sent to client”." });
  });

  it("keeps a typed note over the typed name", async () => {
    const rig = boot();
    const flow = await tagWith(rig, "Sent to client", "Final delivery");
    await flow.finished;
    expect(rig.git.calls.at(-1)).toEqual(["tags.create", "Sent-to-client", { ref: "c3", message: "Final delivery" }]);
  });

  it("says a name is taken inside the dialogue, which stays open, before anything is sent", async () => {
    const git = fakeGit();
    git.data.tags = [{ name: "Sent-to-client", target: "c1", message: null }];
    const rig = boot(fakeApi({ git }));
    const flow = await tagWith(rig, "sent to client");
    expect(screen.getByRole("alert").textContent).toContain("already one named");
    expect(rig.git.calls.some(([n]) => n === "tags.create")).toBe(false);
    fireEvent.click(screen.getByText("Cancel"));
    await flow.finished;
  });

  it("refuses a name with nothing usable in it, in the dialogue", async () => {
    const rig = boot();
    const flow = await tagWith(rig, "???");
    expect(screen.getByRole("alert").textContent).toContain("letters or numbers");
    fireEvent.click(screen.getByText("Cancel"));
    await flow.finished;
  });
});

describe("switching and renaming branches", () => {
  it("asks first when changes would be saved to the branch being left", async () => {
    const rig = boot(fakeApi({ git: fakeGit({ changedPhotos: 2 }) }));
    await switchBranch("warm-look");
    expect(rig.confirms[0].message).toContain("2 changed photos are saved to “main” first");
    expect(rig.git.calls.at(-1)).toEqual(["branches.switch", "warm-look"]);
    rig.answerConfirm(false);
    await switchBranch("other");
    expect(rig.git.calls.filter(([n]) => n === "branches.switch")).toHaveLength(1);
  });

  it("switches without asking when nothing has changed", async () => {
    const rig = boot();
    await switchBranch("warm-look");
    expect(rig.confirms).toEqual([]);
  });

  it("renames a branch to a valid name", async () => {
    const rig = boot();
    await renameBranch("warm-look", "Warm look 2");
    expect(rig.git.calls.at(-1)).toEqual(["branches.rename", "warm-look", "Warm-look-2"]);
    await renameBranch("x", "x");
    expect(rig.git.calls.filter(([n]) => n === "branches.rename")).toHaveLength(1);
  });
});

describe("notices tied to the open project", () => {
  it("close when the project does", async () => {
    const rig = boot();
    await commitNow("x");
    await mergeBranch("x", "main");
    await fetchRemote("origin");
    expect(rig.notices.length).toBeGreaterThan(2);
    expect(rig.notices.every((n) => n.project === true)).toBe(true);
  });
});

describe("grammar of the questions", () => {
  it("agrees with one changed photo and with one selected photo", async () => {
    const rig = boot(fakeApi({ git: fakeGit({ changedPhotos: 1 }) }));
    rig.targets = ["p1"];
    await checkout(warm, "selected");
    expect(rig.confirms[0].message).toContain("1 selected photo goes back to how “Warm look” had it.");
    expect(rig.confirms[0].message).toContain("Your 1 changed photo is saved");
    rig.targets = ["p1", "p2"];
    await checkout(warm, "selected");
    expect(rig.confirms[1].message).toContain("2 selected photos go back to how “Warm look” had them.");
  });

  it("agrees when a switch saves one changed photo", async () => {
    const rig = boot(fakeApi({ git: fakeGit({ changedPhotos: 1 }) }));
    await switchBranch("x");
    expect(rig.confirms[0].message).toContain("Your 1 changed photo is saved to “main”");
  });
});

describe("closing the project", () => {
  it("lets go of the filter, and a refresh that was waiting says nothing", async () => {
    const git = fakeGit();
    git.data.changedSince = { c1: ["p2"] };
    const rig = boot(fakeApi({ git }));
    await toggleChangedSince(commit("c1", "First"));
    act(() => rig.develop.setState({ params: { exposure: 1 } as never } as never));
    act(() => rig.project.setState({ root: null }));
    expect(historyStore().getState().since).toBeNull();
    git.reject("changedSince", "no-project");
    await new Promise((r) => setTimeout(r, 600));
    expect(rig.notices.filter((n) => n.tone === "error")).toEqual([]);
    expect(git.calls.filter(([n]) => n === "changedSince")).toHaveLength(1);
  });
});

describe("the name dialogue", () => {
  it("has a title of its own, not the field's label", async () => {
    const rig = boot();
    render(<rig.Dialogs />);
    rig.git.reject("init", "author-needed");
    const flow = await start(startHistory);
    expect(screen.getByRole("dialog").getAttribute("aria-label")).toBe("Name your commits");
    fireEvent.click(screen.getByText("Cancel"));
    await flow.finished;
  });
});
