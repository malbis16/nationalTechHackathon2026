/**
 * Outcome of each compatibility check (rules 4.B and 4.E). Every code has one fixed
 * outcome, so the list of codes is also the rule-based explanation shown to the citizen.
 * Labels live in the `reasons` dictionary section.
 */
export const CHECK_OUTCOMES = {
  // Pass: the condition is known and favorable.
  category_accepted: "pass",
  subtype_accepted: "pass",
  dropoff_offered: "pass",
  pickup_offered: "pass",
  in_coverage: "pass",
  conditions_documented: "pass",
  available: "pass",
  damaged_accepted: "pass",
  // Pending: unknown is never favorable; the destination needs confirmation.
  subtype_unconfirmed: "pending",
  coverage_unknown: "pending",
  conditions_undocumented: "pending",
  availability_unknown: "pending",
  availability_limited: "pending",
  // Fail: never recommended.
  operator_inactive: "fail",
  operator_unavailable: "fail",
  no_dropoff: "fail",
  no_pickup: "fail",
  outside_coverage: "fail",
  category_not_accepted: "fail",
  subtype_not_accepted: "fail",
  hazardous_not_accepted: "fail",
  needs_guidance: "fail",
} as const;

export type CheckCode = keyof typeof CHECK_OUTCOMES;
export type CheckOutcome = (typeof CHECK_OUTCOMES)[CheckCode];
export const CHECK_CODES = Object.keys(CHECK_OUTCOMES) as CheckCode[];

/** A check result; `itemId` is set for checks about one specific waste item. */
export type Check = { code: CheckCode; itemId?: string };

export const outcomeOf = (check: Check): CheckOutcome => CHECK_OUTCOMES[check.code];
