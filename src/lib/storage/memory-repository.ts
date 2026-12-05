import { emptyData, type RepositoryData } from "./collections";
import type { Repository } from "./repository";

export type { RepositoryData } from "./collections";

/**
 * Plain in-memory repository with no demo seeding. Used to generate the demo history
 * through the real services, and handy for tests.
 */
export function createInMemoryRepository(initial: Partial<RepositoryData> = {}) {
  const snapshot = (): RepositoryData => structuredClone({ ...emptyData(), ...initial });
  let data = snapshot();

  const repository: Repository & { dump(): RepositoryData } = {
    list: async (name) => structuredClone(data[name]),
    save: async (name, item) => {
      const items = data[name] as { id: string }[];
      const index = items.findIndex((existing) => existing.id === item.id);
      if (index === -1) items.push(structuredClone(item));
      else items[index] = structuredClone(item);
    },
    remove: async (name, id) => {
      (data[name] as { id: string }[]) = (data[name] as { id: string }[]).filter((item) => item.id !== id);
    },
    resetDemoData: async () => {
      data = snapshot();
    },
    dump: () => structuredClone(data),
  };
  return repository;
}
