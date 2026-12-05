// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The app's own labels and units for a setting, as changes.ts looks them up.

import type { ParamLookup } from "./changes";
import { api } from "./rt";

export const paramLookup = (): ParamLookup => ({
  describe: (key) => api.params.get(key),
  control: (key) => api.develop.controls.get(key),
  format: (key, value, options) => api.params.format(key, value, options),
});
