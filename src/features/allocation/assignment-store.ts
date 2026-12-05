import { releaseCapacity } from "@/features/operators/capacity";
import { ServiceError, type ServiceContext } from "@/features/shared/service";
import type { Assignment, Operator } from "@/types";

export async function requireOperator(ctx: ServiceContext, operatorId: string): Promise<Operator> {
  const operator = (await ctx.repository.getOperators()).find((op) => op.id === operatorId);
  if (!operator) throw new ServiceError("operator_not_found", [operatorId]);
  return operator;
}

export async function requireAssignment(ctx: ServiceContext, assignmentId: string): Promise<Assignment> {
  const assignment = (await ctx.repository.getAssignments()).find((a) => a.id === assignmentId);
  if (!assignment) throw new ServiceError("assignment_not_found", [assignmentId]);
  return assignment;
}

export async function assignmentsOfLot(ctx: ServiceContext, lotId: string): Promise<Assignment[]> {
  return (await ctx.repository.getAssignments()).filter((a) => a.lotId === lotId);
}

/** Releases whatever an assignment still holds of an operator's capacity (rule 7.4). */
export async function releaseHeldCapacity(ctx: ServiceContext, assignment: Assignment, kg: number) {
  if (kg <= 0) return;
  const operator = await requireOperator(ctx, assignment.operatorId);
  await ctx.repository.saveOperator(releaseCapacity(operator, kg));
}

/**
 * Closes every open assignment of a lot: proposals are cancelled, confirmed ones
 * are cancelled AND release their reserved capacity.
 */
export async function closeOpenAssignments(
  ctx: ServiceContext,
  lotId: string,
  { except, reason = null }: { except?: string; reason?: string | null } = {},
) {
  for (const assignment of await assignmentsOfLot(ctx, lotId)) {
    if (assignment.id === except) continue;
    if (assignment.status !== "proposed" && assignment.status !== "confirmed") continue;
    if (assignment.status === "confirmed") {
      await releaseHeldCapacity(ctx, assignment, assignment.assignedQuantityKg ?? 0);
    }
    await ctx.repository.saveAssignment({
      ...assignment,
      status: "cancelled",
      rejectionReason: reason,
    });
  }
}

