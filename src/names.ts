// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Branch and tag names: what a person types ("Sent to client") as a name git
// accepts ("Sent-to-client"), and what stops one being used.

import { english, type Translate } from "./text";

/** The typed text as a ref name: words joined by dashes, with what git and
 *  Windows refuse taken out. Empty when nothing usable is left. */
export function refNameFrom(typed: string): string {
  return typed
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/[\u0000-\u001f\u007f~^:?*[\]\<>|"'`!@#$%&(){};,=+]/g, "")
    .replace(/\.{2,}/g, ".")
    .replace(/\/{2,}/g, "/")
    .replace(/-{2,}/g, "-")
    .replace(/^[-./]+|[-./]+$/g, "")
    .replace(/\.lock$/i, "");
}

/** Why a typed name can't be used, or null: nothing usable in it, or one that
 *  differs from an existing name only by case. */
export function nameProblem(typed: string, existing: readonly string[], t: Translate = english): string | null {
  const name = refNameFrom(typed);
  if (!name) return t("Use some letters or numbers.");
  if (existing.some((other) => other.toLowerCase() === name.toLowerCase())) return t("There is already one named “{name}”.", { name });
  return null;
}
