import type { Lot, LotEventAction, LotStatus } from "@/types";
import { ServiceError, timestampOf, type ServiceContext } from "@/features/shared/service";

/** Statuses before a confirmed assignment: data can still be edited and re-evaluated. */
export const OPEN_STATUSES: readonly LotStatus[] = [
  "draft",
  "pending_review",
  "evaluated",
  "proposed",
  "rejected",
];

const EVALUATION_OUTCOMES: readonly LotStatus[] = ["pending_review", "evaluated", "proposed"];

/** Allowed lot status transitions (section 8). `processed` and `cancelled` are terminal. */
export const LOT_TRANSITIONS: Record<LotStatus, readonly LotStatus[]> = {
  draft: [...EVALUATION_OUTCOMES, "cancelled"],
  pending_review: [...EVALUATION_OUTCOMES, "draft", "assigned", "rejected", "cancelled"],
  evaluated: [...EVALUATION_OUTCOMES, "draft", "cancelled"],
  proposed: [...EVALUATION_OUTCOMES, "draft", "assigned", "rejected", "cancelled"],
  assigned: ["received", "rejected", "cancelled"],
  received: ["processed"],
  processed: [],
  rejected: [...EVALUATION_OUTCOMES, "draft", "cancelled"],
  cancelled: [],
};

export function canTransition(from: LotStatus, to: LotStatus): boolean {
  return LOT_TRANSITIONS[from].includes(to);
}

export const isOpen = (status: LotStatus) => OPEN_STATUSES.includes(status);

/**
 * Persists a lot change and its history entry. Every status change goes through here,
 * so the history can never miss one. `to === lot.status` records an event without a change.
 */
export async function applyLotChange(
  ctx: ServiceContext,
  lot: Lot,
  to: LotStatus,
  action: LotEventAction,
  { note = "", patch = {} }: { note?: string; patch?: Partial<Lot> } = {},
): Promise<Lot> {
  if (to !== lot.status && !canTransition(lot.status, to)) {
    throw new ServiceError("invalid_transition", [lot.status, to]);
  }
  const timestamp = timestampOf(ctx);
  const updated: Lot = { ...lot, ...patch, status: to, updatedAt: timestamp };
  await ctx.repository.saveLot(updated);
  await ctx.repository.saveEvent({
    id: ctx.newId(),
    lotId: lot.id,
    previousStatus: lot.status,
    newStatus: to,
    action,
    note: note.trim(),
    createdAt: timestamp,
  });
  return updated;
}

export async function requireLot(ctx: ServiceContext, lotId: string): Promise<Lot> {
  const lot = (await ctx.repository.getLots()).find((item) => item.id === lotId);
  if (!lot) throw new ServiceError("lot_not_found", [lotId]);
  return lot;
}
