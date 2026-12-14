import { useSyncExternalStore } from 'react';
import type { GestureType } from 'react-native-gesture-handler';

/** A value screens share, read with `useSyncExternalStore`. */
function store<Value>(initial: Value) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next: Value) {
      value = next;
      for (const listener of listeners) listener();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/*
 * The drawer's sideways swipe. Anything that takes a sideways drag for itself (a dictation press)
 * holds the lock while it has the finger: the swipe is off while one holds it.
 */
const holders = store(0);

/** Takes the lock. The function returned gives it back; calling it again does nothing. */
export function acquireSwipeLock(): () => void {
  holders.set(holders.get() + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders.set(holders.get() - 1);
  };
}

/** Whether something on screen holds the sideways swipe. */
export function useSwipeLocked(): boolean {
  return useSyncExternalStore(holders.subscribe, () => holders.get() > 0);
}

/*
 * The sideways scrolls on screen (a gallery's row): the drawer's pan waits for each to fail,
 * natively, so a drag a scroll takes never opens the drawer.
 */
const scrolls = store<GestureType[]>([]);

/** Registers a sideways scroll. The function returned removes it. */
export function registerSidewaysScroll(scroll: GestureType): () => void {
  scrolls.set([...scrolls.get(), scroll]);
  return () => scrolls.set(scrolls.get().filter((registered) => registered !== scroll));
}

/** The sideways scrolls on screen. */
export function useSidewaysScrolls(): GestureType[] {
  return useSyncExternalStore(scrolls.subscribe, scrolls.get);
}

/**
 * Makes the drawer's pan wait for the sideways scrolls to fail. The drawer types its pan with the
 * gesture library's newer API but builds the legacy one, which has these relations.
 */
export function awaitSidewaysScrolls<Pan>(pan: Pan, waitFor: GestureType[]): Pan {
  if (waitFor.length === 0) return pan;
  return (pan as unknown as GestureType).requireExternalGestureToFail(...waitFor) as unknown as Pan;
}
