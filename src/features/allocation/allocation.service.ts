import { applyLotChange, isOpen, requireLot } from "@/features/lots/lot-status";
import { reserveCapacity } from "@/features/operators/capacity";
import { requireReason, ServiceError, timestampOf, todayOf, type ServiceContext } from "@/features/shared/service";
import type { Assignment, Lot } from "@/types";
import { assignmentsOfLot, closeOpenAssignments, requireOperator } from "./assignment-store";
import { confirmationBlockers, evaluateLot, type EligibleDestination, type LotEvaluation } from "./evaluate";

export type EvaluationOutcome = {
  lot: Lot;
  evaluation: LotEvaluation;
  /** The persisted recommendation, or null when no destination is eligible. */
  proposal: Assignment | null;
};

const reasonsOf = (destination: EligibleDestination) => [...destination.matches, ...destination.pending];

/** Runs the rules engine without saving anything (for previews in the UI). */
export async function previewEvaluation(ctx: ServiceContext, lotId: string): Promise<LotEvaluation> {
  const lot = await requireLot(ctx, lotId);
  return evaluateLot(lot, await ctx.repository.getOperators(), todayOf(ctx));
}

/**
 * Evaluates a lot and stores the recommendation as a *proposed* assignment.
 * Nothing is reserved here: only a person can confirm an assignment.
 */
export async function evaluateAndPropose(ctx: ServiceContext, lotId: string): Promise<EvaluationOutcome> {
  const lot = await requireLot(ctx, lotId);
  if (!isOpen(lot.status)) throw new ServiceError("invalid_transition", [lot.status, "evaluated"]);

  const evaluation = evaluateLot(lot, await ctx.repository.getOperators(), todayOf(ctx));
  await closeOpenAssignments(ctx, lot.id);

  let proposal: Assignment | null = null;
  const best = evaluation.recommendation;
  if (best) {
    proposal = {
      id: ctx.newId(),
      lotId: lot.id,
      operatorId: best.operatorId,
      recommendedQuantityKg: lot.quantity,
      assignedQuantityKg: null,
      receivedQuantityKg: null,
      processedQuantityKg: null,
      score: best.score.total,
      reasons: reasonsOf(best),
      status: "proposed",
      rejectionReason: null,
      rulesVersion: evaluation.rulesVersion,
      createdAt: timestampOf(ctx),
      confirmedAt: null,
    };
    await ctx.repository.saveAssignment(proposal);
  }

  // Review takes precedence: a person must look at the flagged data before assigning.
  const status = evaluation.reviewReasons.length > 0 ? "pending_review" : best ? "proposed" : "evaluated";
  const updated = await applyLotChange(ctx, lot, status, "evaluated", {
    note: evaluation.reviewReasons.join(", "),
  });
  return { lot: updated, evaluation, proposal };
}

/**
 * A person confirms a destination (recommended or any other eligible one).
 * Everything is re-validated against current data before reserving capacity.
 */
export async function confirmAssignment(
  ctx: ServiceContext,
  lotId: string,
  operatorId: string,
  { reviewAcknowledged = false, note = "" }: { reviewAcknowledged?: boolean; note?: string } = {},
): Promise<Assignment> {
  const lot = await requireLot(ctx, lotId);
  if (lot.status !== "proposed" && lot.status !== "pending_review") {
    throw new ServiceError("invalid_transition", [lot.status, "assigned"]);
  }
  if (lot.status === "pending_review" && !reviewAcknowledged) {
    throw new ServiceError("review_not_acknowledged");
  }

  const operator = await requireOperator(ctx, operatorId);
  const today = todayOf(ctx);
  const evaluation = evaluateLot(lot, await ctx.repository.getOperators(), today);
  const destination = evaluation.eligible.find((d) => d.operatorId === operatorId);
  if (!destination) {
    const blocked = evaluation.blocked.find((b) => b.operatorId === operatorId);
    throw new ServiceError("destination_not_eligible", blocked?.blockers ?? []);
  }
  const blockers = confirmationBlockers(lot, operator, today);
  if (blockers.length > 0) throw new ServiceError("confirmation_blocked", blockers);

  // Reserve first: if it throws, nothing has been written for this confirmation.
  await ctx.repository.saveOperator(reserveCapacity(operator, lot.quantity));

  const existing = (await assignmentsOfLot(ctx, lot.id)).find(
    (a) => a.status === "proposed" && a.operatorId === operatorId,
  );
  await closeOpenAssignments(ctx, lot.id, { except: existing?.id });

  const timestamp = timestampOf(ctx);
  const assignment: Assignment = {
    id: existing?.id ?? ctx.newId(),
    lotId: lot.id,
    operatorId,
    recommendedQuantityKg: existing?.recommendedQuantityKg ?? lot.quantity,
    assignedQuantityKg: lot.quantity,
    receivedQuantityKg: null,
    processedQuantityKg: null,
    score: destination.score.total,
    reasons: reasonsOf(destination),
    status: "confirmed",
    rejectionReason: null,
    rulesVersion: evaluation.rulesVersion,
    createdAt: existing?.createdAt ?? timestamp,
    confirmedAt: timestamp,
  };
  await ctx.repository.saveAssignment(assignment);
  await applyLotChange(ctx, lot, "assigned", "assigned", { note });
  return assignment;
}

/** A person rejects the recommendation. The lot can be edited or re-evaluated afterwards. */
export async function rejectProposal(ctx: ServiceContext, lotId: string, reason: string): Promise<Lot> {
  const text = requireReason(reason);
  const lot = await requireLot(ctx, lotId);
  if (lot.status !== "proposed" && lot.status !== "pending_review") {
    throw new ServiceError("invalid_transition", [lot.status, "rejected"]);
  }
  for (const assignment of await assignmentsOfLot(ctx, lot.id)) {
    if (assignment.status !== "proposed") continue;
    await ctx.repository.saveAssignment({ ...assignment, status: "rejected", rejectionReason: text });
  }
  return applyLotChange(ctx, lot, "rejected", "proposal_rejected", { note: text });
}
