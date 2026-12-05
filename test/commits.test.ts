// The log's wording: automatic commits, times, and the versions a commit was made with.

import { describe, expect, it } from "vitest";
import { versionsSummary, aheadBehind, commitTitle, countAheadBehind, isAutomatic, recordedWorkspace, shortId, timeText, workspaceLines } from "../src/commits";

describe("isAutomatic", () => {
  it("follows core's mark on the commit, never its message", () => {
    expect(isAutomatic({ auto: "closed" })).toBe(true);
    expect(isAutomatic({ auto: "before-batch" })).toBe(true);
    expect(isAutomatic({})).toBe(false);
  });
});

describe("aheadBehind", () => {
  it("counts the commits each side holds before the first one they share", () =>
    expect(aheadBehind(["a2", "a1", "base"], ["b1", "base"])).toEqual({ ahead: 2, behind: 1 }));
  it("is null when the logs share nothing in view", () => expect(aheadBehind(["a"], ["b"])).toBeNull());
});

describe("countAheadBehind", () => {
  const line = (n: number, own: string) => [...Array.from({ length: n }, (_, i) => `${own}${n - i}`)];
  const make = (ahead: number, behind: number, shared: number) => {
    const base = Array.from({ length: shared }, (_, i) => `s${shared - i}`);
    const reads: number[] = [];
    const read = async (side: "local" | "remote", limit: number) => {
      reads.push(limit);
      return [...(side === "local" ? line(ahead, "a") : line(behind, "b")), ...base].slice(0, limit);
    };
    return { read, reads };
  };

  it("is exact past 1000 commits on both sides, which a fixed window can't be", async () => {
    const { read, reads } = make(3, 5, 3000);
    expect(await countAheadBehind(read)).toEqual({ ahead: 3, behind: 5 });
    expect(Math.max(...reads)).toBe(200);
  });

  it("widens the window until the logs meet", async () => {
    const { read, reads } = make(450, 10, 5000);
    expect(await countAheadBehind(read)).toEqual({ ahead: 450, behind: 10 });
    expect(Math.max(...reads)).toBe(800);
  });

  it("counts a log whole when the two never meet and both end", async () => {
    expect(await countAheadBehind(async (side) => (side === "local" ? ["a2", "a1"] : ["b1"]))).toEqual({ ahead: 2, behind: 1 });
  });
});

describe("commitTitle", () => {
  it("is the first line", () => expect(commitTitle({ oid: "abcdef0123", message: "Warm look\n\nmore" })).toBe("Warm look"));
  it("falls back to the short id for a commit with no message", () => {
    expect(commitTitle({ oid: "abcdef0123", message: "  " })).toBe("abcdef0");
    expect(shortId("abcdef0123")).toBe("abcdef0");
  });
});

describe("timeText", () => {
  const now = 1_700_000_000;
  it.each([
    [now - 5, "just now"],
    [now - 5 * 60, "5 min ago"],
    [now - 3 * 3600, "3 h ago"],
    [now - 30 * 3600, "Yesterday"],
    [now - 4 * 86400, "4 days ago"],
  ])("reads %i as %s", (timestamp, text) => expect(timeText(timestamp, now)).toBe(text));
  it("gives the date for older commits", () => expect(timeText(now - 30 * 86400, now)).toMatch(/^\d{4}-\d{2}-\d{2}$/));
});

describe("recordedWorkspace", () => {
  const layout = (lock: unknown) => ({ active: "user.a", layout: { id: "user.a", lock } });

  it("lists the versions a commit's workspace recorded, by name", () => {
    const recorded = recordedWorkspace(
      layout({
        mode: "lock",
        recorded: { app: "3.2.10" },
        extensions: { warm: { name: "Warmth", version: "1.2.0" }, basic: { name: "Basic", version: "2.0.1" } },
      }),
    );
    expect(recorded).toEqual({
      app: "3.2.10",
      mode: "lock",
      extensions: [
        { id: "basic", name: "Basic", version: "2.0.1" },
        { id: "warm", name: "Warmth", version: "1.2.0" },
      ],
    });
    expect(workspaceLines(recorded)).toEqual(["Safelight 3.2.10", "Basic 2.0.1", "Warmth 1.2.0"]);
  });

  it("is null when nothing was kept: no workspace, no layout, or a lock that was off", () => {
    expect(recordedWorkspace(null)).toBeNull();
    expect(recordedWorkspace({ active: "custom", layout: null })).toBeNull();
    expect(recordedWorkspace(layout({ mode: "off", extensions: {} }))).toBeNull();
    expect(recordedWorkspace(layout(undefined))).toBeNull();
  });

  it("skips an entry that isn't a version, and names an unnamed one by its id", () => {
    const recorded = recordedWorkspace(layout({ mode: "record", extensions: { a: { version: "1.0.0" }, b: "x", c: { version: 3 } } }));
    expect(recorded?.extensions).toEqual([{ id: "a", name: "a", version: "1.0.0" }]);
    expect(recorded?.app).toBeNull();
  });
});

describe("versionsSummary", () => {
  const made = (ext: Record<string, string>, app = "3.2.10") => ({ app, mode: "lock" as const, extensions: Object.entries(ext).map(([id, version]) => ({ id, name: id.toUpperCase(), version })) });
  it("counts the extensions, and lists only the versions that differ from the latest commit", () => {
    const text = versionsSummary(made({ a: "1.0.0", b: "2.0.0", c: "1.0.0" }), made({ a: "1.0.0", b: "2.1.0" }));
    expect(text?.text).toBe("3 extensions; these differ from the latest commit: B 2.0.0, C 1.0.0");
    expect(text?.full).toBe("Safelight 3.2.10\nA 1.0.0\nB 2.0.0\nC 1.0.0");
  });
  it("says when none differ, and only counts for the latest commit itself", () => {
    expect(versionsSummary(made({ a: "1.0.0" }), made({ a: "1.0.0" }))?.text).toBe("1 extension, the same versions as the latest commit");
    expect(versionsSummary(made({ a: "1.0.0" }), null)?.text).toBe("1 extension");
    expect(versionsSummary(null, null)).toBeNull();
  });
});
