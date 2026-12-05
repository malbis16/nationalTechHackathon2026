import type { z } from "zod";
import { buildDemoDataset } from "@/data/demo-dataset";
import { COLLECTION_NAMES, COLLECTIONS, type CollectionName, type RepositoryData } from "./collections";
import type { Repository } from "./repository";

/** Minimal subset of the Web Storage API, so tests can inject an in-memory store. */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Default key prefix: the simulated workspace. Each workspace uses its own prefix. */
export const DEFAULT_PREFIX = "wasteflow:v3:simulated";

const keyOf = (prefix: string, name: CollectionName | "seeded") => `${prefix}:${name}`;

type Collection<T> = {
  read(): T[];
  remove(id: string): void;
  upsert(item: T): void;
  write(items: T[]): void;
};

function collection<T extends { id: string }>(
  storage: KeyValueStorage,
  key: string,
  schema: z.ZodType<T>,
): Collection<T> {
  const read = (): T[] => {
    const raw = storage.getItem(key);
    if (!raw) return [];
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      console.warn(`[storage] ${key} is not valid JSON; ignoring it`);
      return [];
    }
    if (!Array.isArray(parsed)) return [];
    // Keep valid records, skip corrupted ones instead of losing the whole collection.
    return parsed.flatMap((item) => {
      const result = schema.safeParse(item);
      if (!result.success) console.warn(`[storage] skipped invalid record in ${key}`);
      return result.success ? [result.data] : [];
    });
  };

  const write = (items: T[]) => storage.setItem(key, JSON.stringify(items));

  return {
    read,
    write,
    remove(id) {
      write(read().filter((item) => item.id !== id));
    },
    upsert(item) {
      const valid = schema.parse(item);
      const items = read();
      const index = items.findIndex((existing) => existing.id === valid.id);
      if (index === -1) items.push(valid);
      else items[index] = valid;
      write(items);
    },
  };
}

export type RepositoryOptions = {
  now?: () => Date;
  /** Storage key prefix; isolates one workspace from another. */
  prefix?: string;
  /** Initial data written on first use and on reset. */
  seed?: (now: Date) => Promise<RepositoryData>;
};

export function createLocalStorageRepository(
  storage: KeyValueStorage,
  { now = () => new Date(), prefix = DEFAULT_PREFIX, seed: buildSeed = buildDemoDataset }: RepositoryOptions = {},
): Repository {
  const collections = Object.fromEntries(
    COLLECTION_NAMES.map((name) => [
      name,
      collection(storage, keyOf(prefix, name), COLLECTIONS[name] as z.ZodType<{ id: string }>),
    ]),
  ) as Record<CollectionName, Collection<{ id: string }>>;
  const seededKey = keyOf(prefix, "seeded");

  const seed = async () => {
    const data = await buildSeed(now());
    for (const name of COLLECTION_NAMES) collections[name].write(data[name]);
    storage.setItem(seededKey, now().toISOString());
  };

  // Seed once; afterwards an empty collection is a legitimate state.
  // Concurrent first reads share the same seeding run.
  let seeding: Promise<void> | null = null;
  const ensureSeeded = async () => {
    if (storage.getItem(seededKey)) return;
    seeding ??= seed().finally(() => {
      seeding = null;
    });
    await seeding;
  };

  return {
    async list(name) {
      await ensureSeeded();
      return collections[name].read() as never;
    },
    async save(name, item) {
      await ensureSeeded();
      collections[name].upsert(item);
    },
    async remove(name, id) {
      await ensureSeeded();
      collections[name].remove(id);
    },
    async resetDemoData() {
      await seed();
    },
  };
}

/** In-memory KeyValueStorage, used by tests and as a fallback when localStorage is unavailable. */
export function createMemoryStorage(): KeyValueStorage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}
