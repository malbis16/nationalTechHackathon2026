import { z } from "zod";
import {
  DATA_SOURCES,
  EXPIRY_DATE_TYPES,
  HUMAN_INSPECTION_STATUSES,
  LOT_CATEGORIES,
  LOT_CONDITIONS,
  LOT_STATUSES,
  LOT_TYPES,
  SEPARATION_TYPES,
  UNIT,
  ZONES,
} from "@/types/domain";

export const locationSchema = z.object({
  zone: z.enum(ZONES),
  /** Free-text reference: market, street, stall… */
  address: z.string().trim().min(1).max(200),
});

/**
 * Fields a person (or the AI, after human confirmation) provides when registering a lot.
 * General rules 7.1: positive quantity in kg, category, declared condition,
 * separation and location are mandatory.
 */
export const lotInputSchema = z
  .object({
    type: z.enum(LOT_TYPES),
    category: z.enum(LOT_CATEGORIES),
    quantity: z.number().positive().max(1_000_000),
    unit: z.literal(UNIT).default(UNIT),
    condition: z.enum(LOT_CONDITIONS),
    separation: z.enum(SEPARATION_TYPES),
    expiryDate: z.iso.date().nullable().default(null),
    expiryDateType: z.enum(EXPIRY_DATE_TYPES).default("none"),
    reportedContamination: z.boolean(),
    description: z.string().trim().max(2000).default(""),
    location: locationSchema,
  })
  .refine((lot) => (lot.expiryDateType === "none") === (lot.expiryDate === null), {
    message: "expiryDate and expiryDateType must be provided together",
    path: ["expiryDate"],
  });

export const lotSchema = lotInputSchema.and(
  z.object({
    id: z.string().min(1),
    status: z.enum(LOT_STATUSES),
    humanInspection: z.enum(HUMAN_INSPECTION_STATUSES),
    source: z.enum(DATA_SOURCES),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  }),
);

export type LotLocation = z.infer<typeof locationSchema>;
export type LotInput = z.input<typeof lotInputSchema>;
export type Lot = z.infer<typeof lotSchema>;
