// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The Git History section of Preferences ▸ Extensions, and the panel's live
// read of it.

import { React, api } from "./rt";
import type { SettingsContribution } from "./safelight";

export const HIDE_AUTOMATIC_KEY = "hideAutomatic";

export const GIT_HISTORY_SETTINGS: SettingsContribution = {
  title: "Git History",
  fields: [
    {
      key: HIDE_AUTOMATIC_KEY,
      label: "Hide automatic commits",
      hint: "Safelight commits by itself when you close a project and before it changes many photos at once. They show dimmer in the log; turn this on to leave them out.",
      type: "boolean",
      default: false,
    },
  ],
};

/** One of the extension's stored values, followed as it changes in any window. */
export function useSetting<T>(key: string, fallback: T): T {
  return React.useSyncExternalStore(
    (notify) => api.settings.onChange((changed) => changed === key && notify()),
    () => api.settings.get(key, fallback),
  );
}
