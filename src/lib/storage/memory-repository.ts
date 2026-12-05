import type { Assignment, Lot, LotEvent, Operator } from "@/types";
import type { Repository } from "./repository";

export type RepositoryData = {
  lots: Lot[];
  operators: Operator[];
  assignments: Assignment[];
  events: LotEvent[];
};

const upsert = <T extends { id: string }>(items: T[], item: T) => {
  const index = items.findIndex((existing) => existing.id === item.id);
  if (index === -1) items.push(item);
  else items[index] = item;
};

/**
 * Plain in-memory repository with no demo seeding. Used to generate the demo history
 * through the real services, and handy for tests.
 */
export function createInMemoryRepository(initial: Partial<RepositoryData> = {}) {
  const snapshot = (): RepositoryData => ({
    lots: [...(initial.lots ?? [])],
    operators: [...(initial.operators ?? [])],
    assignments: [...(initial.assignments ?? [])],
    events: [...(initial.events ?? [])],
  });
  let data = snapshot();

  const repository: Repository & { dump(): RepositoryData } = {
    getLots: async () => [...data.lots],
    saveLot: async (lot) => upsert(data.lots, lot),
    getOperators: async () => [...data.operators],
    saveOperator: async (operator) => upsert(data.operators, operator),
    getAssignments: async () => [...data.assignments],
    saveAssignment: async (assignment) => upsert(data.assignments, assignment),
    getEvents: async () => [...data.events],
    saveEvent: async (event) => upsert(data.events, event),
    resetDemoData: async () => {
      data = snapshot();
    },
    dump: () => structuredClone(data),
  };
  return repository;
}
