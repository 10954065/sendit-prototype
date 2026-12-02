"use client";

import { useSyncExternalStore } from "react";

const noSubscribe = () => () => undefined;

/**
 * Reads a browser-only value (feature detection, user agent, storage) without a
 * hydration mismatch: the server snapshot is used during SSR + hydration, then
 * the client snapshot. `getSnapshot` must return a primitive or stable value.
 */
export function useClientValue<T>(getSnapshot: () => T, serverSnapshot: T): T {
  return useSyncExternalStore(noSubscribe, getSnapshot, () => serverSnapshot);
}

/** Same, for values that change over time and emit events (online status, media queries). */
export function useBrowserStore<T>(subscribe: (onChange: () => void) => () => void, getSnapshot: () => T, serverSnapshot: T): T {
  return useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot);
}
