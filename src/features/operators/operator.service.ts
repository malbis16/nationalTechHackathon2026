import { ServiceError, type ServiceContext } from "@/features/shared/service";
import type { Operator } from "@/types";

/** The destinations catalog: active ones first, then by name. */
export async function listOperators(ctx: ServiceContext): Promise<Operator[]> {
  const operators = await ctx.repository.list("operators");
  return operators.toSorted((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
}

export async function getOperator(ctx: ServiceContext, operatorId: string): Promise<Operator> {
  const operator = (await ctx.repository.list("operators")).find((op) => op.id === operatorId);
  if (!operator) throw new ServiceError("not_found", ["operator", operatorId]);
  return operator;
}

export type OperatorStatusChange = Partial<Pick<Operator, "availability" | "active">>;

/**
 * Administration of demo destinations: availability and whether they are active.
 * Changes apply to new matches at once; existing requests keep their destination.
 */
export async function updateOperatorStatus(
  ctx: ServiceContext,
  operatorId: string,
  changes: OperatorStatusChange,
): Promise<Operator> {
  const operator = await getOperator(ctx, operatorId);
  const updated = { ...operator, ...changes };
  await ctx.repository.save("operators", updated);
  return updated;
}
