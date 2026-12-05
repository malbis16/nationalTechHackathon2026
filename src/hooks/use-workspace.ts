"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { WorkspaceMode } from "@/data/workspaces";
import { browserStorage, setWorkspaceMode } from "@/lib/storage";
import { readCurrentUser, readMode, subscribeToWorkspace, writeCurrentUser } from "@/lib/storage/workspace";

/**
 * Active data workspace, shared by every component in the tab and kept in sync across tabs.
 * `mode` is null during server rendering and hydration, until the browser value is read.
 */
export function useWorkspace() {
  const mode = useSyncExternalStore<WorkspaceMode | null>(
    subscribeToWorkspace,
    () => readMode(browserStorage()),
    () => null,
  );
  const setMode = useCallback((next: WorkspaceMode) => setWorkspaceMode(next), []);
  return { mode, setMode };
}

/** Household the person is acting as in the active workspace; null until hydrated. */
export function useCurrentUser() {
  const userId = useSyncExternalStore<string | null>(
    subscribeToWorkspace,
    () => {
      const storage = browserStorage();
      return readCurrentUser(storage, readMode(storage));
    },
    () => null,
  );
  const setUserId = useCallback((next: string) => {
    const storage = browserStorage();
    writeCurrentUser(storage, readMode(storage), next);
  }, []);
  return { userId, setUserId };
}
