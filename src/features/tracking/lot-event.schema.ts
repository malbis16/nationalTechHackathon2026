import { z } from "zod";
import { LOT_EVENT_ACTIONS, LOT_STATUSES } from "@/types/domain";

/** Immutable history entry recorded on every lot status change. */
export const lotEventSchema = z.object({
  id: z.string().min(1),
  lotId: z.string().min(1),
  previousStatus: z.enum(LOT_STATUSES).nullable(),
  newStatus: z.enum(LOT_STATUSES),
  action: z.enum(LOT_EVENT_ACTIONS),
  note: z.string().trim().max(500).default(""),
  createdAt: z.iso.datetime(),
});

export type LotEvent = z.infer<typeof lotEventSchema>;
