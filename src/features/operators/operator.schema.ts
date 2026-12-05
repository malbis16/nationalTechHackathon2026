import { z } from "zod";
import {
  LOT_CATEGORIES,
  LOT_CONDITIONS,
  OPERATOR_AVAILABILITY,
  OPERATOR_TYPES,
  ZONES,
} from "@/types/domain";

/**
 * Receiving organization. Capacity follows rule 7.4:
 * available = maxCapacityKg - committedKg (see `availableCapacityKg`).
 * Only the committed amount is stored, so available capacity can never drift.
 */
export const operatorSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1).max(120),
    type: z.enum(OPERATOR_TYPES),
    acceptedCategories: z.array(z.enum(LOT_CATEGORIES)).min(1),
    acceptedConditions: z.array(z.enum(LOT_CONDITIONS)).min(1),
    requiresSeparatedMaterial: z.boolean(),
    rejectsReportedContamination: z.boolean(),
    maxCapacityKg: z.number().nonnegative(),
    committedKg: z.number().nonnegative(),
    availability: z.enum(OPERATOR_AVAILABILITY),
    active: z.boolean(),
    isDemo: z.boolean(),
    zone: z.enum(ZONES),
  })
  .refine((op) => op.committedKg <= op.maxCapacityKg, {
    message: "committedKg cannot exceed maxCapacityKg",
    path: ["committedKg"],
  });

export type Operator = z.infer<typeof operatorSchema>;

export function availableCapacityKg(operator: Pick<Operator, "maxCapacityKg" | "committedKg">): number {
  return Math.max(0, operator.maxCapacityKg - operator.committedKg);
}
