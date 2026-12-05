import {
  assignmentsOfLot,
  releaseHeldCapacity,
  requireAssignment,
} from "@/features/allocation/assignment-store";
import { applyLotChange, requireLot } from "@/features/lots/lot-status";
import { requireReason, ServiceError, type ServiceContext } from "@/features/shared/service";
import type { Assignment, Lot, LotEvent } from "@/types";

function requireStatus(assignment: Assignment, status: Assignment["status"]) {
  if (assignment.status !== status) {
    throw new ServiceError("invalid_transition", [assignment.status, status]);
  }
}

function requireQuantity(kg: number, max: number) {
  if (!Number.isFinite(kg) || kg <= 0 || kg > max) {
    throw new ServiceError("invalid_quantity", [String(kg), String(max)]);
  }
}

/** Scenario 9: the operator refuses a confirmed assignment. Its reservation is released. */
export async function recordOperatorRejection(
  ctx: ServiceContext,
  assignmentId: string,
  reason: string,
): Promise<Assignment> {
  const text = requireReason(reason);
  const assignment = await requireAssignment(ctx, assignmentId);
  requireStatus(assignment, "confirmed");
  const lot = await requireLot(ctx, assignment.lotId);

  await releaseHeldCapacity(ctx, assignment, assignment.assignedQuantityKg ?? 0);
  const updated: Assignment = { ...assignment, status: "rejected", rejectionReason: text };
  await ctx.repository.saveAssignment(updated);
  await applyLotChange(ctx, lot, "rejected", "operator_rejected", { note: text });
  return updated;
}

/**
 * The operator confirms reception. The received amount may be lower than assigned;
 * the undelivered difference is released from the operator's reservation.
 */
export async function recordReception(
  ctx: ServiceContext,
  assignmentId: string,
  receivedKg: number,
  note = "",
): Promise<Assignment> {
  const assignment = await requireAssignment(ctx, assignmentId);
  requireStatus(assignment, "confirmed");
  const assigned = assignment.assignedQuantityKg ?? 0;
  requireQuantity(receivedKg, assigned);
  const lot = await requireLot(ctx, assignment.lotId);

  await releaseHeldCapacity(ctx, assignment, assigned - receivedKg);
  const updated: Assignment = { ...assignment, status: "received", receivedQuantityKg: receivedKg };
  await ctx.repository.saveAssignment(updated);
  await applyLotChange(ctx, lot, "received", "received", { note });
  return updated;
}

/** Records the amount actually processed. Scenario 10: it may be less than received. */
export async function recordProcessing(
  ctx: ServiceContext,
  assignmentId: string,
  processedKg: number,
  note = "",
): Promise<Assignment> {
  const assignment = await requireAssignment(ctx, assignmentId);
  requireStatus(assignment, "received");
  requireQuantity(processedKg, assignment.receivedQuantityKg ?? 0);
  const lot = await requireLot(ctx, assignment.lotId);

  const updated: Assignment = { ...assignment, status: "processed", processedQuantityKg: processedKg };
  await ctx.repository.saveAssignment(updated);
  await applyLotChange(ctx, lot, "processed", "processed", { note });
  return updated;
}

export type LotHistory = { lot: Lot; events: LotEvent[]; assignments: Assignment[] };

/** Full trace of a lot: status history (oldest first) and every assignment. */
export async function getLotHistory(ctx: ServiceContext, lotId: string): Promise<LotHistory> {
  const lot = await requireLot(ctx, lotId);
  const events = (await ctx.repository.getEvents())
    .filter((event) => event.lotId === lotId)
    .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));
  return { lot, events, assignments: await assignmentsOfLot(ctx, lotId) };
}
