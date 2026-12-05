/**
 * Version of the rules engine. Stored on every assignment so results stay traceable
 * when rules or weights change.
 */
export const RULES_VERSION = "2026.12-mvp.1";

/** Recovery routes (section 5.2). */
export const ROUTES = ["food_recovery", "organic_recovery"] as const;
export type RouteId = (typeof ROUTES)[number];

/**
 * Hard blockers. Any of them makes a route or a destination ineligible.
 * Codes are stable identifiers; human-readable labels live in the i18n dictionaries.
 */
export const BLOCK_CODES = [
  // Route A — food recovery (rule 7.2)
  "not_food_surplus",
  "expired",
  "contamination_reported",
  "condition_spoiled",
  "condition_damaged",
  "inspection_rejected",
  // Operator constraints (rules 7.2, 7.3, 7.4)
  "operator_inactive",
  "availability_not_confirmed",
  "route_not_handled",
  "category_not_accepted",
  "condition_not_accepted",
  "separation_required",
  "contamination_rejected",
  "insufficient_capacity",
] as const;
export type BlockCode = (typeof BLOCK_CODES)[number];

/**
 * Conditions that do not block evaluation but must be resolved by a person
 * before an assignment can be confirmed, or that flag the lot for review.
 */
export const PENDING_CODES = [
  "human_inspection_pending",
  "receiver_acceptance_required",
  "best_before_passed",
  "expiry_date_missing",
  "mixed_material_review",
] as const;
export type PendingCode = (typeof PENDING_CODES)[number];

/** Positive reasons attached to eligible destinations, used to explain the ranking. */
export const MATCH_CODES = [
  "category_accepted",
  "condition_accepted",
  "separation_ok",
  "capacity_available",
  "same_zone",
  "nearby_zone",
  "urgent_lot",
] as const;
export type MatchCode = (typeof MATCH_CODES)[number];

export type ReasonCode = BlockCode | PendingCode | MatchCode;
