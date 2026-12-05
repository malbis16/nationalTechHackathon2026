import { ServiceError, type ServiceContext } from "@/features/shared/service";
import type { Operator } from "@/types";
import { requireOperator } from "@/features/allocation/assignment-store";
import { operatorSchema } from "./operator.schema";

export type OperatorSettings = Partial<Pick<Operator, "maxCapacityKg" | "availability" | "active">>;

export async function listOperators(ctx: ServiceContext): Promise<Operator[]> {
  return ctx.repository.getOperators();
}

/**
 * Edits the configurable demo parameters of an operator. Committed capacity is managed
 * only by assignments, so the maximum can never drop below what is already reserved.
 */
export async function updateOperatorSettings(
  ctx: ServiceContext,
  operatorId: string,
  settings: OperatorSettings,
): Promise<Operator> {
  const operator = await requireOperator(ctx, operatorId);
  const result = operatorSchema.safeParse({ ...operator, ...settings });
  if (!result.success) {
    throw new ServiceError(
      "invalid_operator_settings",
      result.error.issues.map((issue) => issue.path.join(".")),
    );
  }
  await ctx.repository.saveOperator(result.data);
  return result.data;
}

export async function resetDemoData(ctx: ServiceContext): Promise<void> {
  await ctx.repository.resetDemoData();
}
