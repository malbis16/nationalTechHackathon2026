/**
 * Domain vocabularies shared by schemas, the compatibility engine and the UI.
 * Values are stable identifiers; human labels live in the i18n dictionaries.
 */

/** The three families of special waste covered by the MVP. */
export const WASTE_CATEGORIES = ["raee", "batteries", "special"] as const;

/**
 * Subtypes per category (see `WASTE_CATALOG` for their category and handling notes).
 * `other_*` subtypes have no identified management route: they stay pending guidance.
 */
export const WASTE_SUBTYPES = [
  // RAEE (small electrical and electronic equipment)
  "mobile_phone",
  "laptop",
  "tablet",
  "peripheral",
  "charger_cable",
  "small_appliance",
  "other_raee",
  // Batteries
  "household_battery",
  "button_cell",
  "device_battery",
  "other_battery",
  // Other special waste
  "fluorescent_lamp",
  "ink_cartridge",
  "used_cooking_oil",
  "other_special",
] as const;

/** Units are never converted into each other: quantities only add up within the same unit. */
export const QUANTITY_UNITS = ["unit", "kg", "package", "liter"] as const;

/**
 * Physical state declared by the citizen. `swollen_or_leaking` is a hazard: the item
 * is never treated as an ordinary delivery (safety rules, section 4.E).
 */
export const WASTE_CONDITIONS = ["working", "damaged", "swollen_or_leaking", "unknown"] as const;

export const WASTE_ITEM_STATUSES = ["available", "reserved", "delivered"] as const;

/** Drop-off at the operator's point, or pickup at the citizen's home. */
export const DELIVERY_MODES = ["dropoff", "pickup"] as const;

export const REQUEST_STATUSES = [
  "draft",
  "pending",
  "under_review",
  "accepted",
  "scheduled",
  "completed",
  "rejected",
  "cancelled",
] as const;

/** Who, if anyone, has confirmed a request. A sent request is never confirmed by itself. */
export const CONFIRMATION_TYPES = ["not_sent", "awaiting_operator", "operator_confirmed", "demo"] as const;

export const GROUP_STATUSES = [
  "open",
  "collecting",
  "ready_to_submit",
  "submitted",
  "accepted",
  "scheduled",
  "completed",
  "closed",
  "cancelled",
] as const;

export const GROUP_MEMBER_STATUSES = ["active", "withdrawn"] as const;

/** Whose action produced a history entry. */
export const ACTOR_TYPES = ["user", "operator", "system"] as const;

/** A history entry belongs to an individual request or to a neighborhood group. */
export const EVENT_SUBJECTS = ["request", "group"] as const;

export const OPERATOR_TYPES = ["reception_point", "collection_service", "specialized_manager"] as const;

export const AUTHORIZATION_STATUSES = ["verified", "unverified", "not_applicable"] as const;

/** `unknown` is never treated as favorable: such alternatives require confirmation. */
export const OPERATOR_AVAILABILITY = ["available", "limited", "unavailable", "unknown"] as const;

/**
 * Neighborhoods of Santa Cruz de la Sierra used as the location of households, groups and
 * operator coverage. A closed list so that "same zone" comparisons are reliable.
 */
export const NEIGHBORHOODS = [
  "centro",
  "equipetrol",
  "urbari",
  "las_palmas",
  "hamacas",
  "villa_1ro_de_mayo",
  "plan_3000",
  "pampa_de_la_isla",
] as const;

/** Where a record came from: typed by a person, proposed by AI and confirmed, or demo data. */
export const DATA_SOURCES = ["manual", "ai", "demo"] as const;

export type WasteCategory = (typeof WASTE_CATEGORIES)[number];
export type WasteSubtype = (typeof WASTE_SUBTYPES)[number];
export type QuantityUnit = (typeof QUANTITY_UNITS)[number];
export type WasteCondition = (typeof WASTE_CONDITIONS)[number];
export type WasteItemStatus = (typeof WASTE_ITEM_STATUSES)[number];
export type DeliveryMode = (typeof DELIVERY_MODES)[number];
export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export type ConfirmationType = (typeof CONFIRMATION_TYPES)[number];
export type GroupStatus = (typeof GROUP_STATUSES)[number];
export type GroupMemberStatus = (typeof GROUP_MEMBER_STATUSES)[number];
export type ActorType = (typeof ACTOR_TYPES)[number];
export type EventSubject = (typeof EVENT_SUBJECTS)[number];
export type OperatorType = (typeof OPERATOR_TYPES)[number];
export type AuthorizationStatus = (typeof AUTHORIZATION_STATUSES)[number];
export type OperatorAvailability = (typeof OPERATOR_AVAILABILITY)[number];
export type Neighborhood = (typeof NEIGHBORHOODS)[number];
export type DataSource = (typeof DATA_SOURCES)[number];

const isOneOf =
  <T extends readonly string[]>(values: T) =>
  (value: unknown): value is T[number] =>
    typeof value === "string" && values.includes(value);

/** Guards for values that come from outside (URLs, storage). */
export const isDeliveryMode = isOneOf(DELIVERY_MODES);
export const isNeighborhood = isOneOf(NEIGHBORHOODS);
