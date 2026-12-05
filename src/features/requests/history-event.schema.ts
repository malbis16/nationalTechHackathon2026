import { z } from "zod";
import { ACTOR_TYPES, EVENT_SUBJECTS } from "@/types/domain";

/**
 * Immutable history entry of a request or a neighborhood group: every status change and
 * relevant action is recorded with who did it. `action` is a stable code translated by the UI.
 */
export const historyEventSchema = z.object({
  id: z.string().min(1),
  subjectType: z.enum(EVENT_SUBJECTS),
  subjectId: z.string().min(1),
  action: z.string().min(1).max(60),
  previousStatus: z.string().optional(),
  newStatus: z.string().min(1),
  note: z.string().trim().max(500).default(""),
  actorType: z.enum(ACTOR_TYPES),
  createdAt: z.iso.datetime(),
});

export type HistoryEvent = z.infer<typeof historyEventSchema>;
