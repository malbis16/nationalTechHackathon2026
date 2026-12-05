import { z } from "zod";
import {
  AUTHORIZATION_STATUSES,
  NEIGHBORHOODS,
  OPERATOR_AVAILABILITY,
  OPERATOR_TYPES,
  WASTE_CATEGORIES,
  WASTE_SUBTYPES,
} from "@/types/domain";
import { WASTE_CATALOG } from "@/features/waste/catalog";

/**
 * Destination for special waste: a reception point, a collection service or both.
 * Drop-off and pickup are separate services on purpose: a reception point does not
 * necessarily collect at home. Missing information is left empty, never guessed.
 */
export const operatorSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).optional(),
    type: z.enum(OPERATOR_TYPES),

    acceptedCategories: z.array(z.enum(WASTE_CATEGORIES)).min(1),
    /**
     * Subtypes explicitly accepted. When a category has some listed, the others are not
     * accepted; when it has none, which subtypes are accepted is unknown (needs confirmation).
     */
    acceptedSubtypes: z.array(z.enum(WASTE_SUBTYPES)),
    /** Swollen or leaking batteries are only sent where this is explicitly confirmed. */
    acceptsDamagedBatteries: z.boolean(),

    services: z
      .object({ dropOff: z.boolean(), pickup: z.boolean() })
      .refine((s) => s.dropOff || s.pickup, { message: "at least one service" }),

    /** Where pickups are offered. Unset = coverage unknown (not "everywhere"). */
    coverageNeighborhoods: z.array(z.enum(NEIGHBORHOODS)).optional(),
    /** Location of the reception point, when there is one. */
    neighborhood: z.enum(NEIGHBORHOODS).optional(),
    address: z.string().trim().max(200).optional(),
    schedule: z.string().trim().max(200).optional(),
    contactPhone: z.string().trim().max(30).optional(),
    website: z.url().optional(),
    /** Published reception conditions. Unset = not documented. */
    receptionConditions: z.string().trim().max(500).optional(),

    authorizationStatus: z.enum(AUTHORIZATION_STATUSES),
    availability: z.enum(OPERATOR_AVAILABILITY),
    dataSource: z.string().trim().max(200).optional(),
    lastVerifiedAt: z.iso.date().optional(),

    isDemo: z.boolean(),
    active: z.boolean(),
  })
  .refine((op) => op.acceptedSubtypes.every((s) => op.acceptedCategories.includes(WASTE_CATALOG[s].category)), {
    message: "accepted subtypes must belong to accepted categories",
    path: ["acceptedSubtypes"],
  });

export type Operator = z.infer<typeof operatorSchema>;
