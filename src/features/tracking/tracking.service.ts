import {
  assignmentsOfLot,
  releaseHeldCapacity,
  requireAssignment,
} from "@/features/allocation/assignment-store";
import { applyLotChange, requireLot } from "@/features/lots/lot-status";
import { requireReason, ServiceError, type ServiceContext } from "@/features/shared/service";
import type { Assignment, Lot, LotEvent, Operator } from "@/types";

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

/** Where a lot stands after allocation, in the order a person follows it up. */
export const TRACKING_STAGES = ["to_receive", "to_process", "processed", "returned"] as const;
export type TrackingStage = (typeof TRACKING_STAGES)[number];

export type TrackingEntry = {
  lot: Lot;
  stage: TrackingStage;
  /** The assignment being followed: the active one, or the one the operator refused. */
  assignment: Assignment;
  operatorName: string;
};

const STAGE_BY_STATUS: Partial<Record<Lot["status"], { stage: TrackingStage; assignment: Assignment["status"] }>> = {
  assigned: { stage: "to_receive", assignment: "confirmed" },
  received: { stage: "to_process", assignment: "received" },
  processed: { stage: "processed", assignment: "processed" },
  // Only while the lot is still waiting for a new destination after the operator refused it.
  rejected: { stage: "returned", assignment: "rejected" },
};

/** The tracking entry of a lot, or null while it has no confirmed allocation to follow. */
export function trackingEntryFor(
  lot: Lot,
  assignments: readonly Assignment[],
  operators: readonly Operator[],
): TrackingEntry | null {
  const match = STAGE_BY_STATUS[lot.status];
  if (!match) return null;
  const assignment = assignments.filter((a) => a.lotId === lot.id && a.status === match.assignment).at(-1);
  if (!assignment) return null;
  // A refused proposal was never confirmed: only an operator refusal belongs to tracking.
  if (match.stage === "returned" && assignment.confirmedAt === null) return null;
  const operatorName = operators.find((op) => op.id === assignment.operatorId)?.name ?? assignment.operatorId;
  return { lot, stage: match.stage, assignment, operatorName };
}

/**
 * Lots that left allocation: waiting for delivery, waiting for processing, processed,
 * or returned by the operator. Most recent activity first.
 */
export async function listTracking(ctx: ServiceContext): Promise<TrackingEntry[]> {
  const [lots, assignments, operators] = await Promise.all([
    ctx.repository.getLots(),
    ctx.repository.getAssignments(),
    ctx.repository.getOperators(),
  ]);
  return lots
    .map((lot) => trackingEntryFor(lot, assignments, operators))
    .filter((entry) => entry !== null)
    .toSorted((a, b) => b.lot.updatedAt.localeCompare(a.lot.updatedAt));
}

/** Everything the tracking screen of one lot needs. */
export async function getLotTracking(
  ctx: ServiceContext,
  lotId: string,
): Promise<LotHistory & { entry: TrackingEntry | null }> {
  const history = await getLotHistory(ctx, lotId);
  const entry = trackingEntryFor(history.lot, history.assignments, await ctx.repository.getOperators());
  return { ...history, entry };
}
