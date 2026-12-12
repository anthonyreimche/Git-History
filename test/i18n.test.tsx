// Git History in the interface's language (Safelight 3.2.11, #326). Its text
// is keyed by the English: the panel, its dialogues and its notices read it
// through api.i18n, and what it registers (the panel's title, Preferences ▸
// Extensions ▸ Git History, the commit shortcut) Safelight translates under the
// same keys. English plural forms are in locales/en.json. Every locale file
// translates every key the extension shows.
//
// The keys are what activate registers, what the panel asks for while drawn in
// Library and Develop (a picked commit, merge conflicts, branches, tags and
// remotes), and, for the notices and dialogues the actions raise, every text
// literal the source hands to t() or to a confirmation.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import manifest from "../safelight.json";
import { commitNow } from "../src/actions";
import { RECORD_NAMES } from "../src/changes";
import { WORDS } from "../src/errors";
import { activate, deactivate } from "../src/index";
import { GitHistoryPanel } from "../src/Panel";
import { React } from "../src/rt";
import { historyStore } from "../src/store";
import { conflict } from "./support/fake-git";
import { fakeApi, type Rig } from "./support/fake-api";

type Message = string | { one?: string; other: string };

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LOCALES = join(ROOT, "locales");
const locale = (code: string): Record<string, Message> => JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const forms = (message: Message): string[] => (typeof message === "string" ? [message] : Object.values(message).filter((f): f is string => f !== undefined));
const TRANSLATED = manifest.languages.available.filter((code) => code !== "en");

afterEach(() => {
  deactivate();
  cleanup();
});

/** The English literals the source hands to t() and to its confirmations. */
function sourceKeys(): Set<string> {
  const keys = new Set<string>();
  const src = join(ROOT, "src");
  for (const file of readdirSync(src)) {
    if (!/\.tsx?$/.test(file) || file.endsWith(".d.ts")) continue;
    const code = readFileSync(join(src, file), "utf8");
    for (const m of code.matchAll(/\bt\(\s*("(?:[^"\\]|\\.)*")/g)) keys.add(JSON.parse(m[1]));
    for (const m of code.matchAll(/\bconfirm\(\s*"([^"]+)"[\s\S]*?,\s*"([^"]+)"(?:,\s*true)?\)/g)) {
      keys.add(m[1]);
      keys.add(m[2]);
    }
  }
  return keys;
}

async function draw(rig: Rig, module: string): Promise<void> {
  rig.module.current = module;
  historyStore().setState({ open: { Branches: true, Tags: true, Remotes: true } });
  await act(async () => void render(<GitHistoryPanel />));
}

/** Every key Git History shows. */
async function shownKeys(): Promise<Set<string>> {
  const keys = new Set<string>([manifest.name, ...sourceKeys(), ...Object.values(WORDS), ...Object.values(RECORD_NAMES)]);
  const rig = fakeApi();
  activate(rig.api);
  for (const p of rig.panels) keys.add(p.title);
  for (const k of rig.keybindings) keys.add(k.label);
  for (const s of rig.settings) {
    if (s.title) keys.add(s.title);
    for (const f of s.fields) {
      keys.add(f.label);
      if (f.hint) keys.add(f.hint);
    }
  }
  await draw(rig, "library");
  cleanup();
  historyStore().setState({ conflicts: [conflict("p1", "params.exposure"), conflict("p1", "file:sections/zones/areas.json")] });
  await draw(rig, "develop");
  for (const readOnly of ["read-only-folder", "read-only-open", "main-window-only"] as const) {
    cleanup();
    rig.git.status.setState({ readOnly });
    await draw(rig, "library");
  }
  for (const k of rig.asked) keys.add(k);
  return keys;
}

describe("Git History in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", async () => {
    const keys = [...(await shownKeys())].sort();
    for (const code of TRANSLATED) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) for (const form of forms(table[k])) expect(placeholders(form), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("gives English its plural forms only, the many form being the key", async () => {
    const keys = await shownKeys();
    for (const [key, message] of Object.entries(locale("en"))) {
      expect(keys.has(key), key).toBe(true);
      expect(typeof message === "string" ? message : message.other).toBe(key);
      for (const form of forms(message)) expect(placeholders(form)).toEqual(placeholders(key));
    }
  });

  it("gives each translated plural message the forms its language counts with", () => {
    const needed: Record<string, string[]> = { fr: ["one", "other"], de: ["one", "other"], "zh-Hans": ["other"], "zh-Hant": ["other"] };
    for (const key of Object.keys(locale("en"))) {
      for (const code of TRANSLATED) {
        const message = locale(code)[key];
        expect(typeof message === "string" ? [] : Object.keys(message).sort(), `${code} ${key}`).toEqual(needed[code].sort());
      }
    }
  });

  it("draws the panel in the language in use", async () => {
    const fr = locale("fr");
    const rig = fakeApi({ language: "fr", messages: fr });
    activate(rig.api);
    await draw(rig, "library");
    expect(screen.getByRole("button", { name: fr.Commit as string })).toBeTruthy();
    expect(screen.getByRole("list", { name: fr.Commits as string })).toBeTruthy();
    const row = within(screen.getByRole("list", { name: fr.Commits as string })).getAllByRole("listitem")[0];
    expect(within(row).getByRole("button", { name: fr["Photos changed since this commit"] as string })).toBeTruthy();
    await act(async () => void fireEvent.click(within(row).getAllByRole("button")[0]));
    expect(screen.getByRole("button", { name: fr["Check out all"] as string })).toBeTruthy();
  });

  it("says what happened in the language in use", async () => {
    const de = locale("de");
    const rig = fakeApi({ language: "de", messages: de });
    activate(rig.api);
    rig.git.api.commit = () => Promise.resolve(null);
    await commitNow("x");
    expect(rig.notices.at(-1)?.message).toBe(de["Nothing has changed since the last commit."]);
  });
});
