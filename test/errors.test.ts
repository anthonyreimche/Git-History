import { describe, expect, it } from "vitest";
import { explain, type GitErrorCode, isAuthorNeeded, wasCancelled } from "../src/errors";


const gitError = (code: GitErrorCode, message = "raw message") => Object.assign(new Error(message), { code, detail: null });

describe("explain", () => {
  it.each<[GitErrorCode, RegExp]>([
    ["read-only-folder", /read-only/],
    ["main-window-only", /main window/],
    ["not-found", /no longer in the history/],
    ["remote-refused", /allow/],
    ["author-needed", /Your name/],
    ["network", /Couldn't reach/],
  ])("words %s for a person", (code, pattern) => {
    const text = explain(gitError(code));
    expect(text).toMatch(pattern);
    expect(text).not.toContain("raw message");
  });

  it("falls back to the error's own message, then a plain sentence", () => {
    expect(explain(new Error("disk full"))).toBe("disk full");
    expect(explain("odd")).toBe("Something went wrong with the history.");
  });

  it("knows a cancel and a missing name", () => {
    expect(wasCancelled(gitError("cancelled"))).toBe(true);
    expect(wasCancelled(gitError("network"))).toBe(false);
    expect(isAuthorNeeded(gitError("author-needed"))).toBe(true);
    expect(isAuthorNeeded(new Error("x"))).toBe(false);
  });
});
