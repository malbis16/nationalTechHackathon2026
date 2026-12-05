import type { Assignment, Lot, LotEvent, Operator } from "@/types";

/**
 * Persistence contract used by application services.
 * Async on purpose so a remote backend (e.g. Supabase) can replace localStorage
 * without touching the rules engine or the services. `save*` is an upsert by id.
 */
export interface Repository {
  getLots(): Promise<Lot[]>;
  saveLot(lot: Lot): Promise<void>;
  getOperators(): Promise<Operator[]>;
  saveOperator(operator: Operator): Promise<void>;
  getAssignments(): Promise<Assignment[]>;
  saveAssignment(assignment: Assignment): Promise<void>;
  getEvents(): Promise<LotEvent[]>;
  saveEvent(event: LotEvent): Promise<void>;
  /** Wipes this workspace and restores its initial data (regenerated for today). */
  resetDemoData(): Promise<void>;
}
