import { describe, expect, it } from "vitest";
import { nameProblem, refNameFrom } from "../src/names";

describe("refNameFrom", () => {
  it.each([
    ["Sent to client", "Sent-to-client"],
    ["  warm   look ", "warm-look"],
    ["v1.2: final?", "v1.2-final"],
    ["a..b", "a.b"],
    ["--x--", "x"],
    ["notes.lock", "notes"],
  ])("makes %j into %j", (typed, name) => expect(refNameFrom(typed)).toBe(name));
  it("is empty when nothing usable is typed", () => expect(refNameFrom(" ?*~ ")).toBe(""));
});

describe("nameProblem", () => {
  it("refuses a name with nothing usable, and one taken, whatever its case", () => {
    expect(nameProblem("???", [])).toMatch(/letters or numbers/);
    expect(nameProblem("Sent to client", ["sent-to-client"])).toMatch(/already one named “Sent-to-client”/);
    expect(nameProblem("Sent to client", ["other"])).toBeNull();
  });
});
