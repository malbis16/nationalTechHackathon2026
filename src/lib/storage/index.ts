import {
  createLocalStorageRepository,
  createMemoryStorage,
  type KeyValueStorage,
} from "./local-storage-repository";
import type { Repository } from "./repository";

export type { Repository } from "./repository";

let instance: Repository | null = null;

function browserStorage(): KeyValueStorage {
  try {
    if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
  } catch {
    // Access can throw in private mode or when storage is disabled.
  }
  return createMemoryStorage();
}

/** App-wide repository. Call it from Client Components or client-side services only. */
export function getRepository(): Repository {
  // Never cache on the server: a module-level store would be shared across requests.
  if (typeof window === "undefined") return createLocalStorageRepository(createMemoryStorage());
  instance ??= createLocalStorageRepository(browserStorage());
  return instance;
}
