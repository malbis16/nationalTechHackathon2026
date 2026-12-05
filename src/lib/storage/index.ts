import { WORKSPACE_SEEDS, type WorkspaceMode } from "@/data/workspaces";
import {
  createLocalStorageRepository,
  createMemoryStorage,
  type KeyValueStorage,
} from "./local-storage-repository";
import type { Repository } from "./repository";
import { prefixFor, readMode, writeMode } from "./workspace";

export type { Repository } from "./repository";

const instances: Partial<Record<WorkspaceMode, Repository>> = {};
let fallbackStorage: KeyValueStorage | null = null;

export function browserStorage(): KeyValueStorage {
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
  } catch {
    // Access can throw in private mode or when storage is disabled.
  }
  fallbackStorage ??= createMemoryStorage();
  return fallbackStorage;
}

const create = (storage: KeyValueStorage, mode: WorkspaceMode) =>
  createLocalStorageRepository(storage, { prefix: prefixFor(mode), seed: WORKSPACE_SEEDS[mode] });

/** The active workspace mode in this browser. */
export const getWorkspaceMode = (): WorkspaceMode =>
  typeof window === "undefined" ? "own" : readMode(browserStorage());

/** Repository of the given (default: active) workspace. Client Components only. */
export function getRepository(mode: WorkspaceMode = getWorkspaceMode()): Repository {
  // Never cache on the server: a module-level store would be shared across requests.
  if (typeof window === "undefined") return create(createMemoryStorage(), mode);
  instances[mode] ??= create(browserStorage(), mode);
  return instances[mode];
}

/**
 * Switches the active workspace. Turning simulated data on regenerates it for today,
 * so dates and histories are always current when presenting.
 */
export async function setWorkspaceMode(mode: WorkspaceMode): Promise<void> {
  if (mode === "simulated") await getRepository("simulated").resetDemoData();
  writeMode(browserStorage(), mode);
}
