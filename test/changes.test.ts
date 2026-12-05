// A photo's changes as lines: names and units as the sliders show them.

import { describe, expect, it } from "vitest";
import { conflictFile, describeChange, describeChanges, describeValue, fileName, humanize, settingName, type ParamLookup } from "../src/changes";
import type { DevelopControlInfo, GitSettingChange, ParamDescriptor } from "../src/safelight";

const descriptor = (qualifiedKey: string, extra: Partial<ParamDescriptor>): ParamDescriptor =>
  ({ qualifiedKey, localKey: qualifiedKey.split(".").pop(), stageName: "", computed: false, default: 0, ...extra }) as ParamDescriptor;

const all: Record<string, ParamDescriptor> = {
  "ext.detail.amount": descriptor("ext.detail.amount", { stageName: "Local Contrast", label: "Detail", default: 1 }),
  "ext.zones.level": descriptor("ext.zones.level", { stageName: "Zones", label: "Zones level" }),
  "ext.zones.auto": descriptor("ext.zones.auto", { stageName: "Zones", computed: true }),
};
const controls: Record<string, DevelopControlInfo> = {
  exposure: { key: "exposure", label: "Exposure", group: "Basic", toolId: "safelight.basic", kind: "number", min: -5, max: 5, step: 0.05, decimals: 2, unit: "EV", default: 0 },
  temperature: { key: "temperature", label: "Temp", group: "White balance", toolId: "safelight.wb", kind: "number", min: 2000, max: 12000, step: 10, decimals: 0, unit: "K", default: undefined },
  "vignette.amount": { key: "vignette.amount", label: "Amount", group: "Vignette", toolId: "safelight.effects", kind: "number", min: -100, max: 100, step: 1, decimals: 0, default: 0 },
};
const units: Record<string, (v: number, change?: boolean) => string> = { "ext.detail.amount": (v) => String(Math.round(v * 100)) };
const lookup: ParamLookup = {
  describe: (key) => all[key],
  control: (key) => controls[key],
  format: (key, value, options) => (units[key] ? units[key](value, options?.change) : `raw ${value}`),
};

const change = (setting: string, before: unknown, after: unknown): GitSettingChange => ({ setting, before, after });

describe("settingName", () => {
  it("names a photo's own fields", () => {
    expect(settingName("colorLabel", lookup)).toBe("Colour label");
    expect(settingName("rating", lookup)).toBe("Rating");
  });
  it("names a core setting by its slider's own label, else humanizes its key", () => {
    expect(settingName("params.temperature", lookup)).toBe("Temp");
    expect(settingName("params.luminanceNRDetail", lookup)).toBe("Luminance NR detail");
  });
  it("names an extension's value as its tool and label from what it registered", () => {
    expect(settingName("paramBag.ext.detail.amount", lookup)).toBe("Local Contrast › Detail");
    expect(settingName("paramBag.ext.zones.level", lookup)).toBe("Zones level");
  });
  it("names a value whose extension isn't installed by its last word", () =>
    expect(settingName("paramBag.gone.tool.strength", lookup)).toBe("Strength"));
  it("humanizes", () => expect(humanize("whiteBalance")).toBe("White balance"));
});

describe("describeChange", () => {
  it("shows an extension's value in its slider's units", () =>
    expect(describeChange(change("paramBag.ext.detail.amount", 1, 1.75), lookup)).toBe("Local Contrast › Detail: 100 → 175"));

  it("shows a core slider in its units too, signed as the slider is", () =>
    expect(describeChange(change("params.exposure", 0, 1.5), lookup)).toBe("Exposure: 0 → +1.5"));

  it("shows core's temperature as its slider does, with its label and unit", () => {
    expect(describeChange(change("params.temperature", 6600, 6000), lookup)).toBe("Temp: 6600K → 6000K");
    expect(settingName("params.temperature", lookup)).toBe("Temp");
  });

  it("signs a core number only on a slider that goes below zero, and finds a dotted key", () => {
    expect(describeChange(change("params.vignette.amount", -10, 20), lookup)).toBe("Amount: -10 → +20");
  });

  it("rounds a number with no slider, and says On and Off", () => {
    expect(describeChange(change("params.mystery", 0, 0.5555), lookup)).toBe("Mystery: 0 → 0.56");
    expect(describeChange(change("params.autoTone", false, true), lookup)).toBe("Auto tone: Off → On");
  });

  it("lists keywords as words, and a value not yet stored as a dash", () => {
    expect(describeChange(change("keywords", ["a"], ["a", "b"]), lookup)).toBe("Keywords: a → a, b");
    expect(describeChange(change("rating", undefined, 4), lookup)).toBe("Rating: — → 4");
  });

  it("says a curve or mask was edited, as it can't be shown in a line", () =>
    expect(describeChange(change("params.toneCurve", { a: 1 }, { a: 2 }), lookup)).toBe("Tone curve edited"));

  it("reads a value first stored from the extension's default", () =>
    expect(describeChange(change("paramBag.ext.zones.level", undefined, 2), lookup)).toBe("Zones level: raw 0 → raw 2"));
});

describe("describeChanges", () => {
  it("leaves out values an extension works out for each photo, which are never edits", () =>
    expect(describeChanges([change("paramBag.ext.zones.auto", 0, 5), change("rating", 1, 2)], lookup)).toEqual(["Rating: 1 → 2"]));

  it("leaves out a value stored at its starting value, which changed nothing", () =>
    expect(describeChanges([change("paramBag.ext.zones.level", undefined, 0), change("params.temperature", 5500, 5500)], lookup)).toEqual([]));

  it("says once that a commit held no edit, not every setting against its starting look", () => {
    const lines = describeChanges(
      [change("edit", null, {}), change("params.temperature", undefined, 6780), change("params.processVersion", undefined, 2), change("rating", 0, 3)],
      lookup,
    );
    expect(lines).toEqual(["No edit in that commit", "Rating: 0 → 3"]);
  });

  it("says once that the photo has no edit now", () =>
    expect(describeChanges([change("edit", {}, null), change("params.temperature", 6000, undefined)], lookup)).toEqual(["No edit on this photo now"]));
});

describe("describeValue", () => {
  it("shows a side of a conflict in the slider's units", () => expect(describeValue("paramBag.ext.detail.amount", 1.5, lookup)).toBe("150"));
});

describe("whole-file conflicts", () => {
  it("tells a file from a setting", () => {
    expect(conflictFile("file:sections/zones/areas.json")).toBe("sections/zones/areas.json");
    expect(conflictFile("rating")).toBeNull();
  });
  it("names a file by whose data it is", () => {
    expect(fileName("sections/zones/areas.json")).toBe("zones project data");
    expect(fileName("blobs/ab/p1/zones.bin")).toBe("Extension data for a photo");
    expect(fileName("other/x")).toBe("other/x");
  });
});

describe("a core number reads as the slider's value box does", () => {
  it("drops trailing zeros: +1.5, not +1.50", () => {
    expect(describeChange(change("params.exposure", 1.5, 0.5), lookup)).toBe("Exposure: +1.5 → +0.5");
    expect(describeChange(change("params.exposure", -0.25, 1), lookup)).toBe("Exposure: -0.25 → +1");
  });
});
