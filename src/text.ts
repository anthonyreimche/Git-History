// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The words the panel and its notices show, keyed by their English (#326). The
// pure modules take a `Translate`: the panel passes api.i18n's, and one called
// on its own (in Node, in a test) speaks English, the plural forms read from
// locales/en.json as Safelight reads them.

import ENGLISH_PLURALS from "../locales/en.json";

export type MessageValues = Readonly<Record<string, string | number>>;
export type Translate = (key: string, values?: MessageValues) => string;

const fill = (text: string, values?: MessageValues): string =>
  text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));

const plurals: Readonly<Record<string, { one: string; other: string }>> = ENGLISH_PLURALS;
const englishRules = new Intl.PluralRules("en");

export const english: Translate = (key, values) => {
  const forms = plurals[key];
  const count = values?.count;
  if (!forms || typeof count !== "number") return fill(key, values);
  return fill(englishRules.select(count) === "one" ? forms.one : forms.other, values);
};

/** Sentences as one paragraph: Chinese sets them side by side, the others with a space. */
export const sentences = (parts: readonly string[], language: string): string =>
  parts.filter(Boolean).join(language.startsWith("zh") ? "" : " ");
