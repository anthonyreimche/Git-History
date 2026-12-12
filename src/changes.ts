// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// A photo's changes between two commits, as lines a person reads: the setting's
// name as its slider labels it, and its value before and after in the units the
// slider shows.

import type { DevelopControlInfo, GitSettingChange, ParamDescriptor, ParamFormatOptions, SafelightAPI } from "./safelight";
import { english, type Translate } from "./text";

export type FormatParam = SafelightAPI["params"]["format"];

/** How a setting is found in what the app registered: an extension's value by
 *  its qualified key, a core setting by its own key. */
export interface ParamLookup {
  describe(qualifiedKey: string): ParamDescriptor | undefined;
  /** A core setting as its panel shows it (api.develop.controls), by stored key. */
  control(key: string): DevelopControlInfo | undefined;
  format: FormatParam;
}

const ACRONYMS = new Set(["hsl", "nr", "wb", "ev", "lut", "rgb", "ca"]);

export const RECORD_NAMES: Record<string, string> = {
  rating: "Rating",
  flag: "Flag",
  colorLabel: "Colour label",
  keywords: "Keywords",
  rotation: "Rotation",
  stack: "Stack",
  copyName: "Copy name",
  inputProfile: "Input profile",
  edit: "Edit",
};

/** "luminanceNRDetail" → "Luminance NR detail", in Canadian spelling. */
export function humanize(key: string): string {
  const words = key
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((word) => (ACRONYMS.has(word.toLowerCase()) ? word.toUpperCase() : word.toLowerCase()))
    .map((word) => word.replace(/^colo(?=r)/, "colou"));
  const text = words.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The descriptor of an extension's slider, when its extension says. */
function descriptorOf(setting: string, lookup: ParamLookup): ParamDescriptor | undefined {
  return setting.startsWith("paramBag.") ? lookup.describe(setting.slice("paramBag.".length)) : undefined;
}

const controlOf = (setting: string, lookup: ParamLookup): DevelopControlInfo | undefined =>
  setting.startsWith("params.") ? lookup.control(setting.slice("params.".length)) : undefined;

/** A core number as its slider prints it: its places, a + before a positive one
 *  on a slider that goes below zero, and its unit when it is a temperature or an angle. */
function controlText(control: DevelopControlInfo, value: number, change = false): string {
  const places = control.decimals ?? (Number.isInteger(control.step ?? 1) ? 0 : 2);
  const text = String(Number(value.toFixed(places)));
  const signed = (change || (control.min ?? 0) < 0) && value > 0 ? `+${text}` : text;
  return control.unit === "K" || control.unit === "°" ? `${signed}${control.unit}` : signed;
}

/** A setting's name: a photo's own fields by name, a slider by its own label
 *  ("Temp"), an extension's as "Tool › Label". */
export function settingName(setting: string, lookup: ParamLookup, t: Translate = english): string {
  if (setting in RECORD_NAMES) return t(RECORD_NAMES[setting]);
  const descriptor = descriptorOf(setting, lookup);
  if (setting.startsWith("paramBag.")) {
    const key = setting.slice("paramBag.".length);
    if (!descriptor) return humanize(key.slice(key.lastIndexOf(".") + 1));
    const label = descriptor.label ?? humanize(descriptor.localKey);
    return label.startsWith(descriptor.stageName) ? label : `${descriptor.stageName} › ${label}`;
  }
  if (setting.startsWith("params.")) return controlOf(setting, lookup)?.label ?? humanize(setting.slice("params.".length));
  return humanize(setting);
}

function shown(value: unknown, t: Translate, unitsOf?: (value: number) => string): string | null {
  if (value === undefined || value === null) return "—";
  if (typeof value === "number") return unitsOf ? unitsOf(value) : String(Math.round(value * 100) / 100);
  if (typeof value === "boolean") return value ? t("On") : t("Off");
  if (typeof value === "string") return value.length <= 24 ? value || "—" : null;
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
    const text = value.join(", ");
    return text.length <= 40 ? text || "—" : t("{count} keywords", { count: value.length });
  }
  return null;
}

/** An extension value a stage reads at its registered default when the edit
 *  holds none, so a value first stored is "from" that default. */
function valuesOf(change: GitSettingChange, descriptor: ParamDescriptor | undefined): [unknown, unknown] {
  if (!change.setting.startsWith("paramBag.")) return [change.before, change.after];
  return [change.before ?? descriptor?.default, change.after ?? descriptor?.default];
}

/** Whether a change is an edit someone made: a value a photo's extension works
 *  out for itself (`computed`) is not. */
export function isEdit(change: GitSettingChange, lookup: ParamLookup): boolean {
  if (!change.setting.startsWith("paramBag.")) return true;
  return !descriptorOf(change.setting, lookup)?.computed;
}

function unitsFor(setting: string, lookup: ParamLookup): ((value: number) => string) | undefined {
  const descriptor = descriptorOf(setting, lookup);
  if (descriptor) return (value: number, options?: ParamFormatOptions) => lookup.format(descriptor.qualifiedKey, value, options);
  const control = controlOf(setting, lookup);
  return control?.kind === "number" ? (value: number) => controlText(control, value) : undefined;
}

function sides(change: GitSettingChange, lookup: ParamLookup, t: Translate): [string | null, string | null] {
  const descriptor = descriptorOf(change.setting, lookup);
  const unitsOf = unitsFor(change.setting, lookup);
  const [before, after] = valuesOf(change, descriptor);
  return [shown(before, t, unitsOf), shown(after, t, unitsOf)];
}

/** One line: "Temp: 5500 → 6780", or "Tone curve edited" for a curve or mask. */
export function describeChange(change: GitSettingChange, lookup: ParamLookup, t: Translate = english): string {
  const name = settingName(change.setting, lookup, t);
  const [before, after] = sides(change, lookup, t);
  return before === null || after === null ? t("{name} edited", { name }) : t("{name}: {before} → {after}", { name, before, after });
}

const isEditSetting = (setting: string) => setting === "edit" || setting.startsWith("params.") || setting.startsWith("paramBag.");

/** A photo's lines, for the Develop list. A commit that held no edit of the
 *  photo (or a photo with none now) is said so once, not as every setting
 *  against its starting value; a setting whose two sides read the same is no
 *  change. */
export function describeChanges(changes: readonly GitSettingChange[], lookup: ParamLookup, t: Translate = english): string[] {
  const edit = changes.find((change) => change.setting === "edit");
  const others = changes.filter((change) => !isEditSetting(change.setting));
  const lines = others.map((change) => describeChange(change, lookup, t));
  if (edit && (edit.before === null || edit.before === undefined)) return [t("No edit in that commit"), ...lines];
  if (edit && (edit.after === null || edit.after === undefined)) return [t("No edit on this photo now"), ...lines];
  const edits = changes.filter((change) => isEditSetting(change.setting) && isEdit(change, lookup));
  const real = edits.filter((change) => {
    const [before, after] = sides(change, lookup, t);
    return before === null || after === null || before !== after;
  });
  return [...lines, ...real.map((change) => describeChange(change, lookup, t))];
}

/** A merge conflict's whole-file setting ("file:<history path>"), or null for a photo's. */
export function conflictFile(setting: string): string | null {
  return setting.startsWith("file:") ? setting.slice("file:".length) : null;
}

/** What a whole-file conflict is called: the extension whose project data it
 *  is ("sections/<id>/…"), or its data kept with photos ("blobs/…"). */
export function fileName(path: string, t: Translate = english): string {
  const section = /^sections\/([^/]+)\//.exec(path);
  if (section) return t("{id} project data", { id: section[1] });
  return path.startsWith("blobs/") ? t("Extension data for a photo") : path;
}

/** One side of a merge conflict, as the setting shows it. */
export function describeValue(setting: string, value: unknown, lookup: ParamLookup, t: Translate = english): string {
  const descriptor = descriptorOf(setting, lookup);
  const fallback = setting.startsWith("paramBag.") ? descriptor?.default : undefined;
  const text = shown(value ?? fallback, t, unitsFor(setting, lookup));
  return text ?? t("edited");
}
