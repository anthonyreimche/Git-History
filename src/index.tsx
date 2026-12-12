// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Registers the Git History panel (Library and Develop), the "Changed since"
// grid filter and thumbnail badge, and the commit shortcut.

import { forgetCounts } from "./data";
import { clearOwnReference, clearSince, commitWithMessage, refreshSince } from "./actions";
import { GIT_HISTORY_CSS, GitHistoryPanel, PANEL_TITLE } from "./Panel";
import { React, initRuntime } from "./rt";
import type { SafelightAPI, ThumbnailBadgeProps } from "./safelight";
import { GIT_HISTORY_SETTINGS } from "./settings";
import { COMPARE_REFERENCE, createHistoryStore, type CompareReference, type HistoryState } from "./store";

export const EXTENSION_ID = "git-history";
export const PANEL_ID = `${EXTENSION_ID}.panel`;
export const STYLESHEET_ID = `${EXTENSION_ID}.styles`;
export const FILTER_ID = `${EXTENSION_ID}.since`;
export const BADGE_ID = `${EXTENSION_ID}.changed`;
export const REFRESH_MS = 400;
export const COMMIT_ACTION = `${EXTENSION_ID}.commit`;

let stop: (() => void) | null = null;

export function activate(host: SafelightAPI): void {
  initRuntime(host);
  const store = createHistoryStore();

  const registerFilter = ({ since, changed }: HistoryState) =>
    host.registerGridFilter({
      id: FILTER_ID,
      test: (photo) => !since || changed.has(photo.id),
      reads: [],
      onClear: clearSince,
    });
  registerFilter(store.getState());
  const stopFilter = store.subscribe((state, previous) => {
    if (state.since !== previous.since || state.changed !== previous.changed) registerFilter(state);
  });

  function ChangedBadge({ photo }: ThumbnailBadgeProps) {
    const { ThumbnailBadge } = host.components;
    const t = host.i18n.useT();
    const title = store((s) => (s.since && s.changed.has(photo.id) ? s.since.title : null));
    return title === null ? null : (
      <ThumbnailBadge fixed title={t("Differs from “{title}”", { title })}>
        Δ
      </ThumbnailBadge>
    );
  }
  host.registerThumbnailBadge({ id: BADGE_ID, component: ChangedBadge });

  const stopReference = host.variables.subscribe<CompareReference | null>(COMPARE_REFERENCE, (snapshot) =>
    store.setState({ canCompare: true, reference: snapshot.value }),
  );
  const stopPhoto = host.stores.useDevelopStore.subscribe((s, previous) => {
    if (s.photoId !== previous.photoId) clearOwnReference();
  });
  // The filter and badge must stay true with the panel closed: work the photos
  // out again, a moment after the history, the catalogue or the open edit changes.
  let refreshing: ReturnType<typeof setTimeout> | undefined;
  const refreshSoon = () => {
    if (!store.getState().since) return;
    clearTimeout(refreshing);
    refreshing = setTimeout(() => void refreshSince(), REFRESH_MS);
  };
  const stopChanges = host.git?.onChange(refreshSoon);
  const stopProject = host.stores.useProjectStore.subscribe((s, previous) => {
    if (s.root === previous.root) return;
    clearTimeout(refreshing);
    clearSince();
  });
  const stopCatalogue = host.stores.useCatalogStore.subscribe((s, previous) => s.photos !== previous.photos && refreshSoon());
  const stopEdits = host.stores.useDevelopStore.subscribe((s, previous) => s.params !== previous.params && refreshSoon());

  host.registerStylesheet({ id: STYLESHEET_ID, css: GIT_HISTORY_CSS });
  host.registerSettings(GIT_HISTORY_SETTINGS);
  host.registerPanel({
    id: PANEL_ID,
    title: PANEL_TITLE,
    component: GitHistoryPanel,
    defaultDock: { module: "library", direction: "right", order: 6, width: 260 },
    modules: ["library", "develop"],
  });
  host.registerKeybinding({
    id: COMMIT_ACTION,
    label: "Commit to history",
    category: "General",
    defaultCombo: "Ctrl+Alt+S",
    handler: () => void commitWithMessage(),
  });

  stop = () => {
    clearOwnReference();
    clearSince();
    forgetCounts();
    stopFilter();
    stopReference();
    stopPhoto();
    stopChanges?.();
    stopCatalogue();
    stopProject();
    stopEdits();
    clearTimeout(refreshing);
  };
}

export function deactivate(): void {
  stop?.();
  stop = null;
}


