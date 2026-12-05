import { z } from "zod";
import {
  DATA_SOURCES,
  DELIVERY_MODES,
  NEIGHBORHOODS,
  QUANTITY_UNITS,
  WASTE_CATEGORIES,
  WASTE_CONDITIONS,
  WASTE_ITEM_STATUSES,
  WASTE_SUBTYPES,
} from "@/types/domain";
import { belongsTo } from "./catalog";

/** Fields the citizen fills in (manually or after confirming an AI proposal). Rule A.1–A.2. */
const inputFields = z.object({
  name: z.string().trim().min(1).max(80),
  category: z.enum(WASTE_CATEGORIES),
  subtype: z.enum(WASTE_SUBTYPES),
  quantity: z.number().positive().max(10_000),
  unit: z.enum(QUANTITY_UNITS),
  condition: z.enum(WASTE_CONDITIONS),
  description: z.string().trim().max(500).optional(),
  imageUrl: z.string().max(2_000_000).optional(),
  neighborhood: z.enum(NEIGHBORHOODS),
  preferredMode: z.enum(DELIVERY_MODES),
});

const subtypeMatchesCategory = (item: Pick<WasteItemInput, "category" | "subtype">) =>
  belongsTo(item.subtype, item.category);
const subtypeError = { message: "subtype does not belong to category", path: ["subtype"] };

export const wasteItemInputSchema = inputFields.refine(subtypeMatchesCategory, subtypeError);

export type WasteItemInput = z.infer<typeof inputFields>;

export const wasteItemSchema = inputFields
  .extend({
    id: z.string().min(1),
    userId: z.string().min(1),
    status: z.enum(WASTE_ITEM_STATUSES),
    source: z.enum(DATA_SOURCES),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .refine(subtypeMatchesCategory, subtypeError);

export type WasteItem = z.infer<typeof wasteItemSchema>;
