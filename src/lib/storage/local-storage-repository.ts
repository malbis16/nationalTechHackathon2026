import { z } from "zod";
import { buildDemoDataset } from "@/data/demo-dataset";
import type { RepositoryData } from "./memory-repository";
import { assignmentSchema } from "@/features/allocation/assignment.schema";
import { lotSchema } from "@/features/lots/lot.schema";
import { operatorSchema } from "@/features/operators/operator.schema";
import { lotEventSchema } from "@/features/tracking/lot-event.schema";
import type { Repository } from "./repository";

/** Minimal subset of the Web Storage API, so tests can inject an in-memory store. */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Default key prefix: the simulated workspace. Each workspace uses its own prefix. */
export const DEFAULT_PREFIX = "wasteflow:v2:simulated";

const keysFor = (prefix: string) =>
  ({
    lots: `${prefix}:lots`,
    operators: `${prefix}:operators`,
    assignments: `${prefix}:assignments`,
    events: `${prefix}:events`,
    seeded: `${prefix}:seeded`,
  }) as const;

type Collection<T> = {
  read(): T[];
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
  const KEYS = keysFor(prefix);
  const lots = collection(storage, KEYS.lots, lotSchema);
  const operators = collection(storage, KEYS.operators, operatorSchema);
  const assignments = collection(storage, KEYS.assignments, assignmentSchema);
  const events = collection(storage, KEYS.events, lotEventSchema);

  const seed = async () => {
    const data = await buildSeed(now());
    lots.write(data.lots);
    operators.write(data.operators);
    assignments.write(data.assignments);
    events.write(data.events);
    storage.setItem(KEYS.seeded, now().toISOString());
  };

  // Seed demo data once; afterwards an empty collection is a legitimate state.
  // Concurrent first reads share the same seeding run.
  let seeding: Promise<void> | null = null;
  const ensureSeeded = async () => {
    if (storage.getItem(KEYS.seeded)) return;
    seeding ??= seed().finally(() => {
      seeding = null;
    });
    await seeding;
  };

  return {
    async getLots() {
      await ensureSeeded();
      return lots.read();
    },
    async saveLot(lot) {
      await ensureSeeded();
      lots.upsert(lot);
    },
    async getOperators() {
      await ensureSeeded();
      return operators.read();
    },
    async saveOperator(operator) {
      await ensureSeeded();
      operators.upsert(operator);
    },
    async getAssignments() {
      await ensureSeeded();
      return assignments.read();
    },
    async saveAssignment(assignment) {
      await ensureSeeded();
      assignments.upsert(assignment);
    },
    async getEvents() {
      await ensureSeeded();
      return events.read();
    },
    async saveEvent(event) {
      await ensureSeeded();
      events.upsert(event);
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
