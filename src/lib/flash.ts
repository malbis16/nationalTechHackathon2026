"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * One-shot message carried across a client-side navigation (e.g. "Item registered."
 * shown on the list after saving the form). Lives in module memory only.
 */
let pending: string | null = null;
let clearTimer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function publish(message: string | null) {
  pending = message;
  for (const listener of listeners) listener();
}

export const setFlash = (message: string) => publish(message);
export const clearFlash = () => publish(null);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Shows the pending message while the reading screen is visible and drops it once the
 * screen is left or hidden (Next keeps visited pages mounted but hidden, re-running
 * their effects). The clear is deferred so a Strict Mode effect re-run keeps it.
 */
export function useFlash(): string | null {
  const message = useSyncExternalStore(subscribe, () => pending, () => null);
  useEffect(() => {
    clearTimeout(clearTimer);
    return () => {
      clearTimer = setTimeout(clearFlash, 0);
    };
  }, []);
  return message;
}
