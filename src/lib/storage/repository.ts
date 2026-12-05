import type { CollectionName, EntityOf } from "./collections";

/**
 * Persistence contract used by application services.
 * Async on purpose so a remote backend (e.g. Supabase) can replace localStorage
 * without touching the compatibility engine or the services. `save` is an upsert by id.
 */
export interface Repository {
  list<K extends CollectionName>(name: K): Promise<EntityOf<K>[]>;
  save<K extends CollectionName>(name: K, item: EntityOf<K>): Promise<void>;
  /** Deletes by id; a missing id is not an error. */
  remove(name: CollectionName, id: string): Promise<void>;
  /** Wipes this workspace and restores its initial data (regenerated for today). */
  resetDemoData(): Promise<void>;
}
