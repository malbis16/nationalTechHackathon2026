import { z } from "zod";
import { GROUP_MEMBER_STATUSES, GROUP_STATUSES, NEIGHBORHOODS, QUANTITY_UNITS, WASTE_CATEGORIES } from "@/types/domain";

/** A neighborhood group gathering compatible individual requests of one zone. */
export const neighborhoodGroupSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1).max(100),
    description: z.string().trim().max(500).optional(),
    neighborhood: z.enum(NEIGHBORHOODS),
    creatorId: z.string().min(1),
    acceptedCategories: z.array(z.enum(WASTE_CATEGORIES)).min(1),
    /** Only set when defined (by the operator or the organizer); never invented (rule D.7). */
    minimumQuantity: z.number().positive().optional(),
    quantityUnit: z.enum(QUANTITY_UNITS).optional(),
    collectionDeadline: z.iso.date(),
    status: z.enum(GROUP_STATUSES),
    operatorId: z.string().min(1).optional(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .refine((g) => (g.minimumQuantity === undefined) === (g.quantityUnit === undefined), {
    message: "a minimum quantity needs its unit",
    path: ["quantityUnit"],
  });

export type NeighborhoodGroup = z.infer<typeof neighborhoodGroupSchema>;

/** Each member contributes one individual request, so every item stays traceable to its household. */
export const groupMemberSchema = z.object({
  id: z.string().min(1),
  groupId: z.string().min(1),
  userId: z.string().min(1),
  requestId: z.string().min(1),
  joinedAt: z.iso.datetime(),
  status: z.enum(GROUP_MEMBER_STATUSES),
});

export type GroupMember = z.infer<typeof groupMemberSchema>;
