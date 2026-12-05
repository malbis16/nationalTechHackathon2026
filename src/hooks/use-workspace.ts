"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { WorkspaceMode } from "@/data/workspaces";
import { browserStorage, setWorkspaceMode } from "@/lib/storage";
import { readMode, subscribeToMode } from "@/lib/storage/workspace";

/**
 * Active data workspace, shared by every component in the tab and kept in sync across tabs.
 * `mode` is null during server rendering and hydration, until the browser value is read.
 */
export function useWorkspace() {
  const mode = useSyncExternalStore<WorkspaceMode | null>(
    subscribeToMode,
    () => readMode(browserStorage()),
    () => null,
  );
  const setMode = useCallback((next: WorkspaceMode) => setWorkspaceMode(next), []);
  return { mode, setMode };
}
