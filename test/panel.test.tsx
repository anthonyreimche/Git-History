// The panel in a DOM over the fake API and a fake history: the log with
// automatic commits dimmer, what a commit shows, and every button that acts.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { activate, deactivate } from "../src/index";
import { GIT_HISTORY_CSS, GitHistoryPanel } from "../src/Panel";
import { React } from "../src/rt";
import { historyStore } from "../src/store";
import { commit, conflict, fakeGit, WRITTEN, type FakeGit } from "./support/fake-git";
import { fakeApi, type Rig } from "./support/fake-api";

afterEach(() => {
  deactivate();
  cleanup();
});

async function mount(options: { git?: FakeGit; module?: string; settings?: Record<string, unknown>; open?: Record<string, boolean>; descriptors?: Parameters<typeof fakeApi>[0] extends infer O ? (O extends { descriptors?: infer D } ? D : never) : never } = {}): Promise<Rig> {
  const git = options.git ?? fakeGit();
  const rig = fakeApi({ git, settings: options.settings, descriptors: options.descriptors });
  rig.module.current = options.module ?? "library";
  activate(rig.api);
  historyStore().setState({ open: { Branches: true, Tags: true, Remotes: true, ...options.open } });
  await act(async () => {
    render(
      <>
        <GitHistoryPanel />
        <rig.Dialogs />
      </>,
    );
  });
  return rig;
}

const rows = (list: string) => [...within(screen.getByRole("list", { name: list })).getAllByRole("listitem")].filter((r) => r.hasAttribute("data-row"));
const labelOf = (row: Element) => row.querySelector("[data-part=label]")?.textContent;
const detailOf = (row: Element) => row.querySelector("[data-part=detail]")?.textContent;
const commitRow = (title: string) => rows("Commits").find((r) => labelOf(r) === title)!;
const pick = async (title: string) => {
  await act(async () => void fireEvent.click(within(commitRow(title)).getAllByRole("button")[0]));
};
const press = async (name: string | RegExp) => {
  await act(async () => void fireEvent.click(screen.getByRole("button", { name })));
};
const names = (rig: Rig) => rig.git.calls.map(([n]) => n);
const callsOf = (rig: Rig, name: string) => rig.git.calls.filter(([n]) => n === name);

describe("states before the log", () => {
  it("explains a missing permission, and the browser", async () => {
    const rig = fakeApi();
    (rig.api as unknown as { git: undefined }).git = undefined;
    activate(rig.api);
    await act(async () => void render(<GitHistoryPanel />));
    expect(screen.getByText(/needs permission/)).toBeTruthy();
    cleanup();
    await mount({ git: fakeGit({ available: false }) });
    expect(screen.getByText(/desktop app/)).toBeTruthy();
  });

  it("offers to start a history, and starts it", async () => {
    const rig = await mount({ git: fakeGit({ initialized: false }) });
    await press("Start history");
    expect(names(rig)).toContain("init");
  });

  it("won't start one in a read-only folder, and says why", async () => {
    await mount({ git: fakeGit({ initialized: false, readOnly: "read-only-folder" }) });
    expect((screen.getByRole("button", { name: "Start history" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("status").textContent).toContain("read-only");
  });
});

describe("the log", () => {
  it("lists the branch's commits, newest first, with a short time beside the title, and the rest in its tooltip", async () => {
    const git = fakeGit();
    git.data.diffs["c2>c3"] = [{ photoId: "p1", kind: "changed", changes: [] }, { photoId: "p2", kind: "changed", changes: [] }];
    git.data.diffs["c1>c2"] = [{ photoId: "p1", kind: "changed", changes: [] }];
    await mount({ git });
    await waitFor(() => expect(commitRow("Warm look").querySelector("button")?.getAttribute("title")).toContain("Changed 2 photos"));
    expect(rows("Commits").map(labelOf)).toEqual(["Warm look", "Before Paste Settings", "First"]);
    expect(detailOf(commitRow("Warm look"))).not.toContain("·");
    const tip = commitRow("Warm look").querySelector("button")?.getAttribute("title");
    expect(tip).toContain("Anthony");
    expect(tip).toContain("Changed 2 photos");
    expect(commitRow("Before Paste Settings").querySelector("button")?.getAttribute("title")).toContain("Changed 1 photo");
  });

  it("dims the commits Safelight made by itself, and marks where the branch is", async () => {
    await mount();
    expect(commitRow("Before Paste Settings").hasAttribute("data-dimmed")).toBe(true);
    expect(commitRow("Warm look").hasAttribute("data-dimmed")).toBe(false);
    expect(commitRow("Warm look").hasAttribute("data-current")).toBe(true);
  });

  it("leaves the automatic ones out when the preference says", async () => {
    await mount({ settings: { hideAutomatic: true } });
    expect(rows("Commits").map(labelOf)).toEqual(["Warm look", "First"]);
  });

  it("follows the history as it changes", async () => {
    const git = fakeGit();
    await mount({ git });
    git.data.log = [commit("c4", "Softer", { parents: ["c3"] }), ...git.data.log];
    await act(async () => git.changed());
    expect(rows("Commits").map(labelOf)[0]).toBe("Softer");
  });
});

describe("committing", () => {
  it("commits what is typed, then empties the field", async () => {
    const rig = await mount();
    const field = screen.getByLabelText("Commit message") as HTMLInputElement;
    fireEvent.change(field, { target: { value: "Warmer skin" } });
    await press("Commit");
    expect(callsOf(rig, "commit")).toEqual([["commit", "Warmer skin"]]);
    expect(field.value).toBe("");
  });

  it("commits on Enter too", async () => {
    const rig = await mount();
    const field = screen.getByLabelText("Commit message");
    fireEvent.change(field, { target: { value: "x" } });
    await act(async () => void fireEvent.keyDown(field, { key: "Enter" }));
    expect(callsOf(rig, "commit")).toHaveLength(1);
  });

  it("says how much has changed since the last commit", async () => {
    const git = fakeGit({ changedPhotos: 4, changedOther: ["blobs"] });
    await mount({ git });
    expect(screen.getByText("4 photos changed, other data changed")).toBeTruthy();
  });

  it("is off in a pop-out, naming why", async () => {
    await mount({ git: fakeGit({ readOnly: "main-window-only" }) });
    expect((screen.getByRole("button", { name: "Commit" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("status").textContent).toContain("main window");
  });
});

describe("a picked commit", () => {
  it("shows its message, author and the workspace and extension versions it was made with", async () => {
    const git = fakeGit();
    git.data.workspaces.c3 = {
      active: "user.a",
      layout: { lock: { mode: "lock", recorded: { app: "3.2.10" }, extensions: { b: { name: "Basic", version: "2.0.1" } } } },
    };
    git.data.tags = [{ name: "delivered", target: "c3", message: "Sent to client" }];
    await mount({ git });
    await pick("Warm look");
    const made = await screen.findByText(/^Made with 1 extension/);
    expect(made.getAttribute("title")).toContain("Safelight 3.2.10\nBasic 2.0.1");
    expect(screen.getAllByText("delivered").length).toBeGreaterThan(0);
  });

  it("checks out all, behind a question", async () => {
    const rig = await mount();
    await pick("First");
    await press("Check out all");
    expect(rig.confirms).toHaveLength(1);
    expect(callsOf(rig, "checkout")[0]).toEqual(["checkout", { ref: "c1", photoIds: undefined }]);
  });

  it("checks out the selected photos only", async () => {
    const rig = await mount();
    rig.targets = ["p2"];
    await pick("First");
    await press("Check out selected");
    expect(callsOf(rig, "checkout")[0]).toEqual(["checkout", { ref: "c1", photoIds: ["p2"] }]);
  });

  it("starts a branch from it", async () => {
    const rig = await mount();
    await pick("First");
    await press("Branch from here");
    fireEvent.change(await screen.findByRole("textbox", { name: "Branch name" }), { target: { value: "try" } });
    await press("Create and switch");
    expect(callsOf(rig, "branches.create")[0]).toEqual(["branches.create", "try", "c1"]);
  });

  it("tags it", async () => {
    const rig = await mount();
    await pick("Warm look");
    await press("Tag");
    fireEvent.change(await screen.findByRole("textbox", { name: "Tag name" }), { target: { value: "delivered" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Note" }), { target: { value: "Sent to client" } });
    await act(async () => void fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Tag" })));
    expect(callsOf(rig, "tags.create")[0]).toEqual(["tags.create", "delivered", { ref: "c3", message: "Sent to client" }]);
  });

  it("turns every writing button off when the history can only be read", async () => {
    await mount({ git: fakeGit({ readOnly: "read-only-open" }) });
    await pick("First");
    for (const name of ["Check out all", "Check out selected", "Branch from here", "Tag"])
      expect((screen.getByRole("button", { name }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("what changed since a commit", () => {
  it("filters the grid from a row's button, says how many photos differ, and shows all again", async () => {
    const git = fakeGit();
    git.data.changedSince = { c1: ["p2"] };
    const rig = await mount({ git });
    await act(async () => void fireEvent.click(within(commitRow("First")).getByRole("button", { name: "Photos changed since this commit" })));
    expect(historyStore().getState().since?.oid).toBe("c1");
    expect(screen.getByRole("status").textContent).toContain("1 photo differ from “First”");
    expect(rig.filters[0].test({ id: "p1" } as never)).toBe(false);
    await press("Show all photos");
    expect(historyStore().getState().since).toBeNull();
  });

  it("works the photos out again, panel or no panel, when the history, the catalogue or an edit changes", async () => {
    const git = fakeGit();
    git.data.changedSince = { c1: ["p2"] };
    await mount({ git });
    await act(async () => void fireEvent.click(within(commitRow("First")).getByRole("button", { name: "Photos changed since this commit" })));
    git.data.changedSince = { c1: ["p1", "p2"] };
    await act(async () => git.changed());
    await waitFor(() => expect(historyStore().getState().changed.size).toBe(2), { timeout: 2000 });
  });
});

describe("in Develop", () => {
  const descriptors = { "ext.detail.amount": { localKey: "amount", stageName: "Local Contrast", label: "Detail", default: 1 } };

  async function develop() {
    const git = fakeGit();
    git.data.diffs["c1>now"] = [
      {
        photoId: "p1",
        kind: "changed",
        changes: [
          { setting: "params.exposure", before: 0, after: 0.5 },
          { setting: "paramBag.ext.detail.amount", before: 1, after: 1.75 },
        ],
      },
    ];
    const rig = await mount({ git, module: "develop", descriptors });
    await act(async () => void rig.develop.setState({ photoId: "p1" }));
    return rig;
  }

  it("lists the settings that changed in the open photo, named and valued as the app shows them", async () => {
    await develop();
    await pick("First");
    await waitFor(() => expect(screen.getByRole("list", { name: "Settings changed since this commit" })).toBeTruthy());
    expect(rows("Settings changed since this commit").map(labelOf)).toEqual([
      "Exposure: 0 → +0.5",
      "Local Contrast › Detail: amount:1 → amount:1.75",
    ]);
  });

  it("says when the photo is the same as the commit", async () => {
    await develop();
    await pick("Warm look");
    await waitFor(() => expect(screen.getByText("Same as this commit.")).toBeTruthy());
  });

  it("offers Compare on each commit, and hands the commit's version of the photo to Image Comparison", async () => {
    const rig = await develop();
    rig.git.data.photos["c1:p1"] = { photoId: "p1", rating: 0, flag: "none", colorLabel: "none", keywords: [], rotation: 0, stack: null, copyOf: null, copyName: null, edit: { params: {} as never, paramBag: {} } } as never;
    act(() => void rig.api.variables.update("compare.reference", () => null));
    await act(async () => void fireEvent.click(within(commitRow("First")).getByRole("button", { name: "Compare this photo with this commit" })));
    expect(rig.variables.get("compare.reference")).toMatchObject({ photoId: "p1", source: "git-history", id: "c1" });
    expect(within(commitRow("First")).getByRole("button", { name: "Compare this photo with this commit" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("leaves Compare and the changed list out in Library", async () => {
    await mount();
    expect(screen.queryByRole("button", { name: "Compare this photo with this commit" })).toBeNull();
    await pick("First");
    expect(screen.queryByText("Changed in this photo")).toBeNull();
  });
});

describe("branches", () => {
  function twoBranches() {
    const git = fakeGit();
    git.data.branches = [{ name: "main", head: "c3", current: true }, { name: "warm-look", head: "c2", current: false }];
    return git;
  }

  it("switches from the branch picker", async () => {
    const rig = await mount({ git: twoBranches() });
    await act(async () => void fireEvent.change(screen.getByRole("combobox", { name: "Branch" }), { target: { value: "warm-look" } }));
    expect(callsOf(rig, "branches.switch")).toEqual([["branches.switch", "warm-look"]]);
  });

  it("merges another branch into this one, and throws one away, each behind a question", async () => {
    const rig = await mount({ git: twoBranches() });
    await press("Merge warm-look into main");
    expect(callsOf(rig, "merge")).toHaveLength(1);
    await press("Throw away branch warm-look");
    expect(callsOf(rig, "branches.remove")).toEqual([["branches.remove", "warm-look"]]);
    expect(rig.confirms).toHaveLength(2);
  });

  it("offers no merge or removal for the branch you are on", async () => {
    await mount({ git: twoBranches() });
    expect(rows("Branches")).toHaveLength(2);
    expect(within(rows("Branches")[0]).queryByRole("button", { name: /^Merge|^Throw away/ })).toBeNull();
  });
});

describe("merge conflicts", () => {
  it("lists them with the kept side, lets the other be picked, and commits the choice", async () => {
    const git = fakeGit();
    git.data.branches = [{ name: "main", head: "c3", current: true }, { name: "x", head: "c2", current: false }];
    git.data.merge = { kind: "merged", commit: "c4", conflicts: [conflict("p1", "params.exposure", { ours: 0.2, theirs: 0.8 })], ...WRITTEN };
    const rig = await mount({ git });
    await press("Merge x into main");
    const list = within(screen.getByRole("list", { name: "Merge conflicts" }));
    expect(screen.getByText("p1.nef")).toBeTruthy();
    expect(list.getByText("Exposure")).toBeTruthy();
    expect(detailOf(list.getAllByRole("listitem")[0])).toBe("+0.8");
    expect(screen.queryByRole("button", { name: /Apply/ })).toBeNull();
    await press("Mine");
    expect(detailOf(list.getAllByRole("listitem")[0])).toBe("+0.2");
    await press("Apply 1 choice");
    expect(callsOf(rig, "resolve")[0]).toEqual(["resolve", [{ photoId: "p1", setting: "params.exposure", take: "ours" }]]);
    expect(screen.queryByRole("list", { name: "Merge conflicts" })).toBeNull();
  });
});

describe("tags and remotes", () => {
  it("lists tags with their notes, selects the tagged commit, and removes one behind a question", async () => {
    const git = fakeGit();
    git.data.tags = [{ name: "delivered", target: "c1", message: "Sent to client" }];
    const rig = await mount({ git });
    const row = rows("Tags")[0];
    expect(detailOf(row)).toBe("Sent to client");
    await act(async () => void fireEvent.click(within(row).getAllByRole("button")[0]));
    expect(historyStore().getState().selected).toBe("c1");
    await press("Remove tag delivered");
    expect(callsOf(rig, "tags.remove")).toEqual([["tags.remove", "delivered"]]);
  });

  function withRemote() {
    const git = fakeGit();
    git.data.remotes = [{ name: "origin", url: "https://example.com/r.git", usable: true }, { name: "nas", url: "ssh://nas/r", usable: false }];
    git.data.remoteLogs["refs/remotes/origin/main"] = [commit("r9", "Theirs"), commit("c2", "Before Paste Settings"), commit("c1", "First")];
    return git;
  }

  it("shows how far ahead and behind the branch is, and not fetched yet", async () => {
    const git = withRemote();
    await mount({ git });
    await waitFor(() => expect(detailOf(rows("Remotes")[0])).toBe("↑1 ↓1"));
    expect(detailOf(rows("Remotes")[1])).toBe("https only");
  });

  it("says not fetched for a remote whose branch hasn't come yet", async () => {
    const git = withRemote();
    delete git.data.remoteLogs["refs/remotes/origin/main"];
    await mount({ git });
    await waitFor(() => expect(detailOf(rows("Remotes")[0])).toBe("not fetched"));
  });

  it("fetches, pushes and pulls", async () => {
    const rig = await mount({ git: withRemote() });
    await press("Fetch from origin");
    await press("Push to origin");
    await press("Pull from origin");
    expect(names(rig).filter((n) => n.startsWith("remotes.") && n !== "remotes.list")).toEqual(["remotes.fetch", "remotes.push", "remotes.pull"]);
  });

  it("offers no actions on a remote that can't be used", async () => {
    await mount({ git: withRemote() });
    expect(within(rows("Remotes")[1]).queryByRole("button", { name: /Fetch/ })).toBeNull();
  });

  it("adds a remote from the two fields", async () => {
    const rig = await mount({ git: withRemote() });
    const add = screen.getByRole("button", { name: "Add remote" }) as HTMLButtonElement;
    expect(add.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Remote name"), { target: { value: "backup" } });
    fireEvent.change(screen.getByLabelText("Remote address"), { target: { value: "https://example.com/b.git" } });
    await press("Add remote");
    expect(callsOf(rig, "remotes.add")[0]).toEqual(["remotes.add", "backup", "https://example.com/b.git"]);
    expect((screen.getByLabelText("Remote name") as HTMLInputElement).value).toBe("");
  });

  it("explains in the panel when the log can't be read", async () => {
    const git = fakeGit();
    git.reject("log", "damaged");
    const rig = await mount({ git });
    expect(rig.notices.at(-1)?.message).toContain("damaged");
  });
});

describe("styles", () => {
  it("keeps every rule at zero specificity", () => {
    for (const selector of GIT_HISTORY_CSS.match(/^[^{]+(?=\{)/gm) ?? []) expect(selector.trim().startsWith(":where(")).toBe(true);
  });
});

describe("what Safelight marks automatic", () => {
  it("dims and hides only commits core marks, never a person's own that starts with Before", async () => {
    const git = fakeGit();
    git.data.log = [commit("c4", "Before the client call", { parents: ["c3"] }), ...git.data.log];
    await mount({ git, settings: { hideAutomatic: true } });
    expect(rows("Commits").map(labelOf)).toEqual(["Before the client call", "Warm look", "First"]);
  });
});

describe("a long history", () => {
  function long(count: number) {
    const git = fakeGit();
    git.data.log = Array.from({ length: count }, (_, i) => commit(`c${count - i}`, `Commit ${count - i}`, { parents: [`c${count - i - 1}`] }));
    return git;
  }

  it("shows older commits a page at a time", async () => {
    const git = long(250);
    git.status.setState({ head: "c250" });
    await mount({ git });
    expect(rows("Commits")).toHaveLength(200);
    await press("Show older commits");
    await waitFor(() => expect(rows("Commits")).toHaveLength(250));
    expect(screen.queryByRole("button", { name: "Show older commits" })).toBeNull();
  });

  it("offers no more when the log fits the page", async () => {
    await mount();
    expect(screen.queryByRole("button", { name: "Show older commits" })).toBeNull();
  });

  it("opens a commit past the page when its tag is clicked", async () => {
    const git = long(250);
    git.data.tags = [{ name: "delivered", target: "c10", message: "Sent to client" }];
    await mount({ git });
    await act(async () => void fireEvent.click(within(rows("Tags")[0]).getAllByRole("button")[0]));
    await waitFor(() => expect(screen.getByRole("region", { name: "Commit c10" }) ?? screen.getByText("Commit c10")).toBeTruthy());
    expect(callsOf({ git } as Rig, "log").some(([, o]) => (o as { ref?: string }).ref === "c10")).toBe(true);
  });
});

describe("whole-file merge conflicts", () => {
  it("are named by whose data they are, with no values to compare", async () => {
    const git = fakeGit();
    git.data.branches = [{ name: "main", head: "c3", current: true }, { name: "x", head: "c2", current: false }];
    git.data.merge = { kind: "merged", commit: "c4", conflicts: [conflict("", "file:sections/zones/areas.json", { ours: undefined, theirs: undefined })], ...WRITTEN };
    const rig = await mount({ git });
    await press("Merge x into main");
    const row = rows("Merge conflicts").find((r) => labelOf(r) === "Whole file")!;
    expect(screen.getByText("zones project data")).toBeTruthy();
    expect(detailOf(row)).toBe("theirs");
    await press("Mine");
    expect(detailOf(row)).toBe("mine");
    await press("Apply 1 choice");
    expect(callsOf(rig, "resolve")[0]).toEqual(["resolve", [{ photoId: "", setting: "file:sections/zones/areas.json", take: "ours" }]]);
  });
});

describe("hints stay in tooltips", () => {
  it("puts no explanation in the panel: only bare empty states", async () => {
    await mount();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/None yet|A remote keeps|Tag a commit to mark|This is where the branch/);
    expect(screen.getByText("No tags").getAttribute("title")).toContain("mark a delivery");
    expect(screen.getByText("No remotes").getAttribute("title")).toContain("copy somewhere else");
  });
});

describe("what the log keeps short", () => {
  it("keeps the author and the count out of the row, where they would squeeze the title", async () => {
    const git = fakeGit();
    git.data.log = [commit("c4", "Colleague's look", { by: "Rig Tester", parents: ["c3"] }), ...git.data.log];
    await mount({ git });
    expect(detailOf(commitRow("Colleague's look"))).not.toContain("Rig Tester");
    expect(commitRow("Colleague's look").querySelector("button")?.getAttribute("title")).toContain("Rig Tester");
  });

  it("groups merge conflicts under their photo, so a row is the setting and its value", async () => {
    const git = fakeGit();
    git.data.branches = [{ name: "main", head: "c3", current: true }, { name: "x", head: "c2", current: false }];
    git.data.merge = { kind: "merged", commit: "c4", conflicts: [conflict("p1", "params.exposure"), conflict("p1", "rating")], ...WRITTEN };
    await mount({ git });
    await press("Merge x into main");
    expect(screen.getAllByText("p1.nef")).toHaveLength(1);
    expect(rows("Merge conflicts").map(labelOf)).toEqual(["Exposure", "Rating"]);
  });
});

describe("folded sections", () => {
  it("stay as the person left them when the panel is mounted again", async () => {
    await mount({ open: { Tags: false } });
    expect(screen.queryByRole("list", { name: "Tags" })).toBeNull();
    await press("Tags");
    expect(historyStore().getState().open.Tags).toBe(true);
    cleanup();
    await act(async () => void render(<GitHistoryPanel />));
    expect(screen.getByRole("button", { name: "Tags" }).getAttribute("aria-expanded")).toBe("true");
  });
});

describe("a merge that changed nothing here", () => {
  it("says so, not that 0 photos were restored", async () => {
    const git = fakeGit();
    git.data.branches = [{ name: "main", head: "c3", current: true }, { name: "x", head: "c2", current: false }];
    git.data.merge = { kind: "merged", commit: "c4", conflicts: [], ...WRITTEN, restored: [] };
    const rig = await mount({ git });
    await press("Merge x into main");
    expect(rig.notices.at(-1)?.message).toContain("Nothing changed here.");
    expect(rig.notices.at(-1)?.message).not.toContain("0 photos");
  });
});

describe("read-only", () => {
  it("gives a disabled button the reason as its tooltip", async () => {
    await mount({ git: fakeGit({ readOnly: "read-only-folder" }) });
    await pick("First");
    for (const name of ["Commit", "Check out all", "Branch from here", "Tag"])
      expect(screen.getByRole("button", { name }).getAttribute("title")).toContain("read-only");
  });

  it("offers no switching or renaming on a branch row", async () => {
    const git = fakeGit({ readOnly: "read-only-open" });
    git.data.branches = [{ name: "main", head: "c3", current: true }, { name: "x", head: "c2", current: false }];
    await mount({ git });
    expect(screen.queryByRole("button", { name: /^Rename/ })).toBeNull();
    expect(rows("Branches")[1].querySelector("button")?.getAttribute("title")).not.toContain("Switch to");
  });
});

describe("a project still opening", () => {
  it("makes no notice of its own when a background read finds no project", async () => {
    const git = fakeGit();
    git.reject("log", "no-project");
    const rig = await mount({ git });
    expect(rig.notices).toEqual([]);
  });
});

describe("branches", () => {
  it("renames from the row, as a valid name", async () => {
    const git = fakeGit();
    git.data.branches = [{ name: "main", head: "c3", current: true }, { name: "x", head: "c2", current: false }];
    const rig = await mount({ git });
    await press("Rename x");
    expect(callsOf(rig, "branches.rename")).toEqual([["branches.rename", "x", "Warm-look-2"]]);
  });
});

describe("tag rows", () => {
  it("show what was typed when the tag name is its dashed form, and the note otherwise", async () => {
    const git = fakeGit();
    git.data.tags = [
      { name: "Sent-to-client", target: "c1", message: "Sent to client" },
      { name: "v1", target: "c2", message: "Final delivery" },
    ];
    await mount({ git });
    expect(rows("Tags").map(labelOf)).toEqual(["Sent to client", "v1"]);
    expect(detailOf(rows("Tags")[1])).toBe("Final delivery");
  });
});

describe("the open photo's changes", () => {
  it("also follow the commit the grid is filtered to, with no commit picked", async () => {
    const git = fakeGit();
    git.data.changedSince = { c1: ["p1"] };
    git.data.diffs["c1>now"] = [{ photoId: "p1", kind: "changed", changes: [{ setting: "params.exposure", before: 0, after: 0.5 }] }];
    const rig = await mount({ git, module: "develop" });
    await act(async () => void rig.develop.setState({ photoId: "p1" }));
    await act(async () => void fireEvent.click(within(commitRow("First")).getByRole("button", { name: "Photos changed since this commit" })));
    await waitFor(() => expect(rows("Settings changed since this commit").map(labelOf)).toEqual(["Exposure: 0 → +0.5"]));
  });

  it("say a commit held no edit once, not every setting", async () => {
    const git = fakeGit();
    git.data.diffs["c1>now"] = [
      { photoId: "p1", kind: "changed", changes: [{ setting: "edit", before: null, after: {} }, { setting: "params.temperature", before: undefined, after: 6780 }] },
    ];
    const rig = await mount({ git, module: "develop" });
    await act(async () => void rig.develop.setState({ photoId: "p1" }));
    await pick("First");
    await waitFor(() => expect(rows("Settings changed since this commit").map(labelOf)).toEqual(["No edit in that commit"]));
  });
});

describe("renaming a branch", () => {
  function two() {
    const git = fakeGit();
    git.data.branches = [{ name: "main", head: "c3", current: true }, { name: "alt", head: "c2", current: false }];
    return git;
  }

  it("never switches to it: a click on the row does nothing, Switch is its own action", async () => {
    const rig = await mount({ git: two() });
    await act(async () => void fireEvent.click(within(rows("Branches")[1]).getAllByRole("button")[0]));
    await act(async () => void fireEvent.doubleClick(within(rows("Branches")[1]).getAllByRole("button")[0]));
    expect(callsOf(rig, "branches.switch")).toEqual([]);
    await press("Rename alt");
    expect(callsOf(rig, "branches.switch")).toEqual([]);
    await press("Switch to alt");
    expect(callsOf(rig, "branches.switch")).toEqual([["branches.switch", "alt"]]);
  });
});

describe("tags and thumbnails", () => {
  it("show the typed label on a commit's tag chip, as in the list", async () => {
    const git = fakeGit();
    git.data.tags = [{ name: "Sent-to-client", target: "c3", message: "Sent to client" }];
    await mount({ git });
    await pick("Warm look");
    expect(document.querySelector("[data-badge-chip]")?.textContent).toBe("Sent to client");
  });

  it("keeps the Δ badge its size in a small filmstrip cell", async () => {
    const rig = await mount();
    const Badge = rig.badges[0].component;
    historyStore().setState({ since: { oid: "c1", title: "First" }, changed: new Set(["p1"]) });
    await act(async () => void render(<Badge photo={{ id: "p1" } as never} />));
    expect(document.querySelector("[data-badge]")?.hasAttribute("data-fixed")).toBe(true);
  });
});

describe("the open photo's changes while editing goes on", () => {
  it("follow each new step of its edit, with the counts of changed photos unchanged", async () => {
    const git = fakeGit({ changedPhotos: 1 });
    git.data.diffs["c1>now"] = [{ photoId: "p1", kind: "changed", changes: [{ setting: "params.exposure", before: 0, after: 0.5 }] }];
    const rig = await mount({ git, module: "develop" });
    await act(async () => void rig.develop.setState({ photoId: "p1" }));
    await pick("First");
    await waitFor(() => expect(rows("Settings changed since this commit").map(labelOf)).toEqual(["Exposure: 0 → +0.5"]));
    git.data.diffs["c1>now"] = [
      { photoId: "p1", kind: "changed", changes: [{ setting: "params.exposure", before: 0, after: 0.5 }, { setting: "rating", before: 0, after: 2 }] },
    ];
    await act(async () => void rig.develop.setState({ history: [{}, {}] as never, historyIndex: 1 }));
    await waitFor(() => expect(rows("Settings changed since this commit")).toHaveLength(2));
  });
});
