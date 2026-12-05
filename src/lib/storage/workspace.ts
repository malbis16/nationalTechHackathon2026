import { DEFAULT_HOUSEHOLD, DEFAULT_WORKSPACE, isWorkspaceMode, type WorkspaceMode } from "@/data/workspaces";
import type { KeyValueStorage } from "./local-storage-repository";

export const MODE_KEY = "wasteflow:v3:mode";
const CHANGE_EVENT = "wasteflow:workspace-change";

export const prefixFor = (mode: WorkspaceMode) => `wasteflow:v3:${mode}`;
export const currentUserKey = (mode: WorkspaceMode) => `${prefixFor(mode)}:currentUser`;

const notify = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGE_EVENT));
};

export function readMode(storage: KeyValueStorage): WorkspaceMode {
  const value = storage.getItem(MODE_KEY);
  return isWorkspaceMode(value) ? value : DEFAULT_WORKSPACE;
}

export function writeMode(storage: KeyValueStorage, mode: WorkspaceMode) {
  storage.setItem(MODE_KEY, mode);
  notify();
}

/**
 * Household the person acts as. The own workspace has a single one; in simulated data
 * the presenter can switch between demo households to show each scenario.
 */
export function readCurrentUser(storage: KeyValueStorage, mode: WorkspaceMode): string {
  if (mode === "own") return DEFAULT_HOUSEHOLD.own;
  return storage.getItem(currentUserKey(mode)) || DEFAULT_HOUSEHOLD[mode];
}

export function writeCurrentUser(storage: KeyValueStorage, mode: WorkspaceMode, userId: string) {
  storage.setItem(currentUserKey(mode), userId);
  notify();
}

/** Notifies on workspace changes (mode or household) from this tab or other tabs. */
export function subscribeToWorkspace(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === MODE_KEY || event.key?.endsWith(":currentUser")) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}
