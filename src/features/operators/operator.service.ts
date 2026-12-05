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
