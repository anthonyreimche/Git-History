// What activate() registers, and the grid filter, badge and shortcut it sets up.

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import manifest from "../safelight.json";
import pkg from "../package.json";
import { toggleChangedSince } from "../src/actions";
import { BADGE_ID, COMMIT_ACTION, EXTENSION_ID, FILTER_ID, PANEL_ID, STYLESHEET_ID, activate, deactivate } from "../src/index";
import { GitHistoryPanel } from "../src/Panel";
import { React } from "../src/rt";
import { historyStore } from "../src/store";
import { commit, fakeGit } from "./support/fake-git";
import { fakeApi, photo, type Rig } from "./support/fake-api";

afterEach(() => {
  deactivate();
  cleanup();
});

function boot(options: Parameters<typeof fakeApi>[0] = {}): Rig {
  const rig = fakeApi(options);
  activate(rig.api);
  return rig;
}

describe("manifest", () => {
  it("declares the git permission with a reason, and the licence and versions", () => {
    expect(manifest.id).toBe("git-history");
    expect(EXTENSION_ID).toBe(manifest.id);
    expect(manifest.permissions.git).toBe(true);
    expect(manifest.permissions.reason.length).toBeGreaterThan(20);
    expect(manifest.license).toBe("GPL-3.0-or-later");
    expect(manifest.minAppVersion).toBe("3.2.10");
    expect(pkg.version).toBe(manifest.version);
  });
});

describe("activate", () => {
  it("registers one panel for Library and Develop, under the manifest's id", () => {
    const rig = boot();
    expect(rig.panels).toEqual([
      {
        id: PANEL_ID,
        title: "Git History",
        component: GitHistoryPanel,
        defaultDock: { module: "library", direction: "right", order: 6, width: 260 },
        modules: ["library", "develop"],
      },
    ]);
    for (const id of [PANEL_ID, STYLESHEET_ID, FILTER_ID, BADGE_ID, COMMIT_ACTION]) expect(id.startsWith(`${manifest.id}.`)).toBe(true);
  });

  it("registers the commit shortcut on keys no other registered default holds", () => {
    const rig = boot();
    expect(rig.keybindings).toHaveLength(1);
    expect(rig.keybindings[0]).toMatchObject({ id: COMMIT_ACTION, label: "Commit to history", defaultCombo: "Ctrl+Alt+S" });
  });

  it("registers its preference for hiding automatic commits, off by default", () => {
    const rig = boot();
    expect(rig.settings[0].fields).toMatchObject([{ key: "hideAutomatic", type: "boolean", default: false }]);
  });

  it("opens the commit dialogue from the shortcut, and commits what is typed", async () => {
    const rig = boot();
    render(<rig.Dialogs />);
    act(() => rig.keybindings[0].handler());
    const dialog = await screen.findByRole("dialog", { name: "Commit to history" });
    expect(dialog).toBeTruthy();
    const input = screen.getByLabelText("Message") as HTMLInputElement;
    await act(async () => {
      input.focus();
      const { fireEvent } = await import("@testing-library/react");
      fireEvent.change(input, { target: { value: "Warmer skin" } });
      fireEvent.click(screen.getByText("Commit"));
    });
    expect(rig.git.calls.find(([name]) => name === "commit")).toEqual(["commit", "Warmer skin"]);
    expect(rig.notices.at(-1)).toMatchObject({ tone: "success", message: "Committed “Warmer skin”." });
  });

  it("says so, with no dialogue, when the project has no history yet", async () => {
    const rig = boot({ git: fakeGit({ initialized: false }) });
    await act(async () => rig.keybindings[0].handler());
    expect(rig.notices.at(-1)).toMatchObject({ tone: "warning" });
    expect(rig.git.calls.some(([name]) => name === "commit")).toBe(false);
  });
});

describe("the grid filter and the thumbnail badge", () => {
  function setup() {
    const git = fakeGit();
    git.data.changedSince = { c1: ["p2"] };
    return boot({ git, photos: [photo("p1"), photo("p2")] });
  }
  const filterShows = (rig: Rig, id: string) => rig.filters.find((f) => f.id === FILTER_ID)!.test(photo(id));

  it("shows every photo until a commit is picked, and declares it reads no photo field", () => {
    const rig = setup();
    expect(filterShows(rig, "p1")).toBe(true);
    expect(rig.filters[0].reads).toEqual([]);
  });

  it("filters the grid to the photos that differ from the commit", async () => {
    const rig = setup();
    await act(() => toggleChangedSince(commit("c1", "First")));
    expect(filterShows(rig, "p2")).toBe(true);
    expect(filterShows(rig, "p1")).toBe(false);
  });

  it("lets go when picked again, and when Library's Clear filters calls onClear", async () => {
    const rig = setup();
    const first = commit("c1", "First");
    await act(() => toggleChangedSince(first));
    await act(() => toggleChangedSince(first));
    expect(filterShows(rig, "p1")).toBe(true);
    await act(() => toggleChangedSince(first));
    expect(filterShows(rig, "p1")).toBe(false);
    act(() => rig.filters[0].onClear?.());
    expect(filterShows(rig, "p1")).toBe(true);
    expect(historyStore().getState().since).toBeNull();
  });

  it("marks the changed photos' thumbnails while the filter is on, with the commit named", async () => {
    const rig = setup();
    const Badge = rig.badges[0].component;
    render(
      <>
        <Badge photo={photo("p2")} />
        <Badge photo={photo("p1")} />
      </>,
    );
    expect(document.querySelectorAll("[data-badge]")).toHaveLength(0);
    await act(() => toggleChangedSince(commit("c1", "First")));
    const badges = document.querySelectorAll("[data-badge]");
    expect(badges).toHaveLength(1);
    expect(badges[0].getAttribute("title")).toBe("Differs from “First”");
  });

  it("tells the person when no photo differs, and still shows the (empty) result", async () => {
    const rig = setup();
    await act(() => toggleChangedSince(commit("c2", "Before Paste Settings")));
    expect(rig.notices.at(-1)?.message).toContain("No photo differs");
    expect(filterShows(rig, "p1")).toBe(false);
  });

  it("clears the filter when the extension stops", async () => {
    const rig = setup();
    await act(() => toggleChangedSince(commit("c1", "First")));
    deactivate();
    expect(historyStore().getState().since).toBeNull();
    expect(filterShows(rig, "p1")).toBe(true);
  });
});
