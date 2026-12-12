// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// What a failed api.git call says to the person: in photographers' words, by
// the error's code, never the raw message.

import type { GitErrorCode, GitErrorLike, GitStatus } from "./safelight";
import { english, type Translate } from "./text";

export type { GitErrorCode };

export const WORDS: Record<GitErrorCode, string> = {
  unavailable: "Project history works in the desktop app only.",
  "no-project": "Open a project first.",
  "not-initialized": "This project has no history yet. Start one first.",
  "not-open": "The history isn't open yet. Try again in a moment.",
  "read-only-folder": "This folder is read-only, so its history can be looked at but not changed.",
  "read-only-open": "This project was opened read-only, so its history can be looked at but not changed.",
  "main-window-only": "Only the main window can change the history. Switch to the main window and try again.",
  "author-needed": "Give your name first, in Preferences ▸ Previews ▸ Your name.",
  "not-found": "That commit, branch or tag is no longer in the history.",
  "name-taken": "That name is already in use.",
  "bad-name": "That name can't be used. Use letters, numbers and dashes, with no spaces.",
  "bad-path": "That name can't be used in a folder name.",
  moved: "The history changed while this was running. Try again.",
  "too-new": "This history was made by a newer Safelight. Update Safelight to change it.",
  "too-large": "That is too large for the history to hold.",
  damaged: "The history looks damaged and couldn't be read.",
  "auth-required": "The remote wanted a user name and password, and none was given.",
  "remote-refused": "You didn't allow Git History to use that remote. Try again and choose Allow when asked.",
  "remote-rejected": "The remote refused the change. Pull first to bring in what it has, then try again.",
  "remote-unsupported": "Only https addresses work for remotes so far.",
  network: "Couldn't reach the remote. Check the connection and the address.",
  cancelled: "Cancelled.",
  "not-yet": "That isn't available yet.",
};

const isGitError = (error: unknown): error is GitErrorLike =>
  error instanceof Error && typeof (error as { code?: unknown }).code === "string";

/** The notice text for a failure: its code's words, else the error's own. */
export function explain(error: unknown, t: Translate = english): string {
  if (isGitError(error) && error.code in WORDS) return t(WORDS[error.code]);
  return error instanceof Error && error.message ? error.message : t("Something went wrong with the history.");
}

/** Whether the person ended it themselves, which needs no notice. */
export const wasCancelled = (error: unknown): boolean => isGitError(error) && error.code === "cancelled";

export const isAuthorNeeded = (error: unknown): boolean => isGitError(error) && error.code === "author-needed";

/** Why writes are off, for the tooltip of a button that is. */
export function readOnlyWords(reason: Exclude<GitStatus["readOnly"], false>, t: Translate = english): string {
  return t(WORDS[reason]);
}

/** Failures of a background read that a project still opening explains: not
 *  worth a notice of their own. */
export const isOpeningError = (error: unknown): boolean =>
  isGitError(error) && ["no-project", "not-open", "not-initialized", "unavailable"].includes(error.code);
