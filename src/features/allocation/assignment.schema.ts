import { z } from "zod";
import { ASSIGNMENT_STATUSES } from "@/types/domain";

const kg = z.number().nonnegative();

/**
 * Links a lot to an operator. Quantities stay separate on purpose:
 * recommended ≠ assigned ≠ received ≠ processed.
 */
export const assignmentSchema = z.object({
  id: z.string().min(1),
  lotId: z.string().min(1),
  operatorId: z.string().min(1),
  recommendedQuantityKg: kg,
  assignedQuantityKg: kg.nullable(),
  receivedQuantityKg: kg.nullable(),
  processedQuantityKg: kg.nullable(),
  score: z.number().min(0).max(100),
  /** Reason codes produced by the rules engine. */
  reasons: z.array(z.string()),
  status: z.enum(ASSIGNMENT_STATUSES),
  rejectionReason: z.string().trim().max(500).nullable(),
  rulesVersion: z.string().min(1),
  createdAt: z.iso.datetime(),
  confirmedAt: z.iso.datetime().nullable(),
});

export type Assignment = z.infer<typeof assignmentSchema>;
