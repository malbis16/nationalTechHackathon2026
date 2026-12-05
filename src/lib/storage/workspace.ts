import { DEFAULT_WORKSPACE, isWorkspaceMode, type WorkspaceMode } from "@/data/workspaces";
import type { KeyValueStorage } from "./local-storage-repository";

export const MODE_KEY = "wasteflow:v3:mode";
const MODE_EVENT = "wasteflow:mode-change";

export const prefixFor = (mode: WorkspaceMode) => `wasteflow:v3:${mode}`;

export function readMode(storage: KeyValueStorage): WorkspaceMode {
  const value = storage.getItem(MODE_KEY);
  return isWorkspaceMode(value) ? value : DEFAULT_WORKSPACE;
}

export function writeMode(storage: KeyValueStorage, mode: WorkspaceMode) {
  storage.setItem(MODE_KEY, mode);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(MODE_EVENT));
}

/** Notifies on mode changes from this tab (custom event) or other tabs (storage event). */
export function subscribeToMode(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === MODE_KEY) onChange();
  };
  window.addEventListener(MODE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(MODE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}
