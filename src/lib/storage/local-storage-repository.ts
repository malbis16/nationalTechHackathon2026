import { z } from "zod";
import { createDemoLots } from "@/data/demo-lots";
import { demoOperators } from "@/data/demo-operators";
import { assignmentSchema } from "@/features/allocation/assignment.schema";
import { lotSchema } from "@/features/lots/lot.schema";
import { operatorSchema } from "@/features/operators/operator.schema";
import { lotEventSchema } from "@/features/tracking/lot-event.schema";
import type { Repository } from "./repository";

/** Minimal subset of the Web Storage API, so tests can inject an in-memory store. */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const PREFIX = "wasteflow:v1";
const KEYS = {
  lots: `${PREFIX}:lots`,
  operators: `${PREFIX}:operators`,
  assignments: `${PREFIX}:assignments`,
  events: `${PREFIX}:events`,
  seeded: `${PREFIX}:seeded`,
} as const;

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

export function createLocalStorageRepository(
  storage: KeyValueStorage,
  { now = () => new Date() }: { now?: () => Date } = {},
): Repository {
  const lots = collection(storage, KEYS.lots, lotSchema);
  const operators = collection(storage, KEYS.operators, operatorSchema);
  const assignments = collection(storage, KEYS.assignments, assignmentSchema);
  const events = collection(storage, KEYS.events, lotEventSchema);

  const seed = () => {
    lots.write(createDemoLots(now()));
    operators.write(demoOperators);
    assignments.write([]);
    events.write([]);
    storage.setItem(KEYS.seeded, now().toISOString());
  };

  // Seed demo data once; afterwards an empty collection is a legitimate state.
  const ensureSeeded = () => {
    if (!storage.getItem(KEYS.seeded)) seed();
  };

  return {
    async getLots() {
      ensureSeeded();
      return lots.read();
    },
    async saveLot(lot) {
      ensureSeeded();
      lots.upsert(lot);
    },
    async getOperators() {
      ensureSeeded();
      return operators.read();
    },
    async saveOperator(operator) {
      ensureSeeded();
      operators.upsert(operator);
    },
    async getAssignments() {
      ensureSeeded();
      return assignments.read();
    },
    async saveAssignment(assignment) {
      ensureSeeded();
      assignments.upsert(assignment);
    },
    async getEvents() {
      ensureSeeded();
      return events.read();
    },
    async saveEvent(event) {
      ensureSeeded();
      events.upsert(event);
    },
    async resetDemoData() {
      seed();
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
