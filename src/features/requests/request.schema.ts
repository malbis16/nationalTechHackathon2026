import { z } from "zod";
import { CONFIRMATION_TYPES, DELIVERY_MODES, NEIGHBORHOODS, REQUEST_STATUSES } from "@/types/domain";

/** An individual request: one household, one or more of its waste items, one destination. */
export const collectionRequestSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  wasteItemIds: z.array(z.string().min(1)).min(1),
  requestType: z.enum(DELIVERY_MODES),
  operatorId: z.string().min(1).optional(),
  neighborhood: z.enum(NEIGHBORHOODS),
  /** Only shared with the operator for pickups, when the citizen decides to. */
  address: z.string().trim().max(200).optional(),
  preferredDate: z.iso.date().optional(),
  preferredTimeSlot: z.string().trim().max(60).optional(),
  status: z.enum(REQUEST_STATUSES),
  confirmationType: z.enum(CONFIRMATION_TYPES),
  notes: z.string().trim().max(500).optional(),
  /** Stored when the operator (or the citizen) gives one. */
  rejectionReason: z.string().trim().max(500).optional(),
  scheduledFor: z.iso.datetime().optional(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type CollectionRequest = z.infer<typeof collectionRequestSchema>;
