// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// What the panel, the grid filter, the thumbnail badge and the shortcut share:
// the commit picked, the commit the grid is filtered "since", the merge's
// conflicts, and the compare reference.

import { api } from "./rt";
import type { AppStore, DevelopParams, GitConflict } from "./safelight";

export const SOURCE = "git-history";
export const COMPARE_REFERENCE = "compare.reference";

/** The edit Image Comparison shows as Before, shared as the variable
 *  `compare.reference` (see that extension's README). */
export interface CompareReference {
  photoId: string;
  source: string;
  id: string;
  label: string;
  params: DevelopParams;
  paramBag: Readonly<Record<string, unknown>>;
}

export interface SinceFilter {
  oid: string;
  title: string;
}

export interface HistoryState {
  /** The commit picked in the log. */
  selected: string | null;
  /** Set: the grid shows only the photos in `changed`. */
  since: SinceFilter | null;
  changed: ReadonlySet<string>;
  /** The last merge's conflicts, and the side chosen for each ("photoId\0setting"). */
  conflicts: GitConflict[];
  choices: Record<string, "ours" | "theirs">;
  /** How many calls are running. */
  busy: number;
  /** Whether an extension that shows a Before has registered the compare reference. */
  canCompare: boolean;
  reference: CompareReference | null;
  /** Which folded sections are open, by title; they stay as the person left them when the panel is mounted again. */
  open: Record<string, boolean>;
}

const INITIAL: HistoryState = {
  selected: null,
  since: null,
  changed: new Set(),
  conflicts: [],
  choices: {},
  busy: 0,
  canCompare: false,
  reference: null,
  open: {},
};

let store: AppStore<HistoryState> | null = null;

export function historyStore(): AppStore<HistoryState> {
  if (!store) throw new Error("[git-history] store used before activate()");
  return store;
}

export function createHistoryStore(): AppStore<HistoryState> {
  store = api.stores.create<HistoryState>()(() => ({ ...INITIAL }));
  return store;
}

export const conflictKey = (c: Pick<GitConflict, "photoId" | "setting">): string => `${c.photoId}\0${c.setting}`;
