import { useSyncExternalStore } from 'react';

/*
 * The spatial layout's state, shared by its panes and by the screens pushed over it (the search,
 * the settings): the page in front, and what the panel on the right shows. The panel stays once
 * opened: swiping back to the home keeps it, a swipe from the home brings it back.
 */

/** The pages, left to right: the sidebar, the home, the panel. */
export type Page = 'sidebar' | 'home' | 'panel';

/** What the panel shows. A new conversation has no id until its first message starts it. */
export type PanelTarget =
  | { kind: 'agent'; agentId: string; messageId?: string }
  | { kind: 'conversation'; conversationId: string; messageId?: string }
  | { kind: 'new'; session: string };

export interface SpatialState {
  page: Page;
  panel: PanelTarget | null;
}

let state: SpatialState = { page: 'home', panel: null };
const listeners = new Set<() => void>();

function setState(next: SpatialState) {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The current state, read outside React (a gesture's end, the back button). */
export function spatialState(): SpatialState {
  return state;
}

/** The state, rendered: re-rendered when the page or the panel changes. */
export function useSpatialState(): SpatialState {
  return useSyncExternalStore(subscribe, spatialState);
}

/** Opens `panel` on the right and brings it in front. */
export function openPanel(panel: PanelTarget) {
  setState({ page: 'panel', panel });
}

/** Brings a page in front. The panel can only come in front once something is in it. */
export function showPage(page: Page) {
  if (page === 'panel' && state.panel === null) return;
  if (state.page === page) return;
  setState({ ...state, page });
}

/** Empties the panel (its conversation was deleted, its agent too) and comes back home. */
export function closePanel() {
  setState({ page: 'home', panel: null });
}

/** Whether `target` is what the panel shows. */
export function isShown(target: PanelTarget, panel: PanelTarget | null): boolean {
  if (!panel || panel.kind !== target.kind) return false;
  if (panel.kind === 'agent' && target.kind === 'agent') return panel.agentId === target.agentId;
  if (panel.kind === 'conversation' && target.kind === 'conversation') {
    return panel.conversationId === target.conversationId;
  }
  return false;
}
