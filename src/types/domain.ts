/**
 * Domain vocabularies shared by schemas, the rules engine and the UI.
 * Values are stable identifiers; human labels live in the i18n dictionaries.
 */

export const LOT_TYPES = ["food_surplus", "organic_waste"] as const;

export const LOT_CATEGORIES = [
  "fruits",
  "vegetables",
  "bakery",
  "dairy",
  "packaged_goods",
  "prepared_food",
  "vegetable_scraps",
  "garden_waste",
  "mixed_organic",
] as const;

/** Condition as declared by the generator. It never certifies food safety. */
export const LOT_CONDITIONS = ["good", "near_expiry", "damaged", "spoiled"] as const;

export const SEPARATION_TYPES = ["separated", "mixed"] as const;

/** `use_by` = fecha de vencimiento; `best_before` = consumo preferente. Never conflate them. */
export const EXPIRY_DATE_TYPES = ["use_by", "best_before", "none"] as const;

export const HUMAN_INSPECTION_STATUSES = ["pending", "approved", "rejected", "not_required"] as const;

export const DATA_SOURCES = ["manual", "ai", "demo"] as const;

export const LOT_STATUSES = [
  "draft",
  "pending_review",
  "evaluated",
  "proposed",
  "assigned",
  "received",
  "processed",
  "rejected",
  "cancelled",
] as const;

/** What happened in a lot's history entry (section 8). Labels live in the dictionaries. */
export const LOT_EVENT_ACTIONS = [
  "registered",
  "edited",
  "inspection_recorded",
  "evaluated",
  "proposal_rejected",
  "assigned",
  "operator_rejected",
  "received",
  "processed",
  "cancelled",
] as const;

export const OPERATOR_TYPES = ["food_recovery", "composting", "organic_processing"] as const;

export const OPERATOR_AVAILABILITY = ["confirmed", "unconfirmed", "unavailable"] as const;

export const ASSIGNMENT_STATUSES = [
  "proposed",
  "confirmed",
  "received",
  "processed",
  "rejected",
  "cancelled",
] as const;

/** Santa Cruz de la Sierra zones, used for the logistics convenience score. */
export const ZONES = ["centro", "norte", "sur", "este", "oeste"] as const;

/** Every quantity in the MVP is expressed in kilograms. */
export const UNIT = "kg" as const;

export type LotType = (typeof LOT_TYPES)[number];
export type LotCategory = (typeof LOT_CATEGORIES)[number];
export type LotCondition = (typeof LOT_CONDITIONS)[number];
export type SeparationType = (typeof SEPARATION_TYPES)[number];
export type ExpiryDateType = (typeof EXPIRY_DATE_TYPES)[number];
export type HumanInspectionStatus = (typeof HUMAN_INSPECTION_STATUSES)[number];
export type DataSource = (typeof DATA_SOURCES)[number];
export type LotStatus = (typeof LOT_STATUSES)[number];
export type LotEventAction = (typeof LOT_EVENT_ACTIONS)[number];
export type OperatorType = (typeof OPERATOR_TYPES)[number];
export type OperatorAvailability = (typeof OPERATOR_AVAILABILITY)[number];
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];
export type Zone = (typeof ZONES)[number];
