import { availableCapacityKg } from "@/features/operators/operator.schema";
import type { Lot, LotCategory, Operator, OperatorType } from "@/types";
import { daysBetween } from "@/lib/utils/dates";
import type { BlockCode, PendingCode, RouteId } from "./reasons";

/** Data the rules need about a lot. Only these fields influence the decision. */
export type LotFacts = Pick<
  Lot,
  | "type"
  | "category"
  | "quantity"
  | "condition"
  | "separation"
  | "expiryDate"
  | "expiryDateType"
  | "reportedContamination"
  | "humanInspection"
  | "location"
>;

export type RouteCheck = {
  route: RouteId;
  /** True when no lot-level blocker applies. Destinations are checked separately. */
  open: boolean;
  blockers: BlockCode[];
  pending: PendingCode[];
};

/** Which operator types serve each route. */
export const ROUTE_OPERATOR_TYPES: Record<RouteId, readonly OperatorType[]> = {
  food_recovery: ["food_recovery"],
  organic_recovery: ["composting", "organic_processing"],
};

/** Categories where a missing expiry date must be reviewed before donating. */
const DATE_SENSITIVE_CATEGORIES: readonly LotCategory[] = ["dairy", "packaged_goods", "prepared_food"];

export function routeForOperator(type: OperatorType): RouteId {
  return ROUTE_OPERATOR_TYPES.food_recovery.includes(type) ? "food_recovery" : "organic_recovery";
}

/**
 * Route A — food recovery (rule 7.2). The declared condition never certifies safety:
 * even an open route still requires human inspection and receiver acceptance.
 */
export function checkFoodRoute(lot: LotFacts, today: string): RouteCheck {
  const blockers: BlockCode[] = [];
  const pending: PendingCode[] = [];

  if (lot.type !== "food_surplus") blockers.push("not_food_surplus");

  if (lot.expiryDate) {
    const passed = daysBetween(today, lot.expiryDate) < 0;
    // Only a use-by date blocks; a passed best-before date needs the receiver's policy.
    if (passed && lot.expiryDateType === "use_by") blockers.push("expired");
    if (passed && lot.expiryDateType === "best_before") pending.push("best_before_passed");
  } else if (lot.type === "food_surplus" && DATE_SENSITIVE_CATEGORIES.includes(lot.category)) {
    pending.push("expiry_date_missing");
  }

  if (lot.reportedContamination) blockers.push("contamination_reported");
  if (lot.condition === "spoiled") blockers.push("condition_spoiled");
  if (lot.condition === "damaged") blockers.push("condition_damaged");
  if (lot.humanInspection === "rejected") blockers.push("inspection_rejected");

  if (lot.humanInspection !== "approved") pending.push("human_inspection_pending");
  pending.push("receiver_acceptance_required");

  return { route: "food_recovery", open: blockers.length === 0, blockers, pending };
}

/**
 * Route B — organic recovery (rule 7.3). Its constraints are all operator-specific:
 * a lot unfit for consumption is NOT automatically fit for composting.
 */
export function checkOrganicRoute(lot: LotFacts): RouteCheck {
  const pending: PendingCode[] = [];
  if (lot.separation === "mixed") pending.push("mixed_material_review");
  return { route: "organic_recovery", open: true, blockers: [], pending };
}

/** Every operator-level constraint that `operator` violates for `lot` (empty = eligible). */
export function checkOperator(lot: LotFacts, operator: Operator, route: RouteId): BlockCode[] {
  const blockers: BlockCode[] = [];

  if (!operator.active) blockers.push("operator_inactive");
  if (operator.availability !== "confirmed") blockers.push("availability_not_confirmed");
  if (!ROUTE_OPERATOR_TYPES[route].includes(operator.type)) blockers.push("route_not_handled");
  if (!operator.acceptedCategories.includes(lot.category)) blockers.push("category_not_accepted");
  if (!operator.acceptedConditions.includes(lot.condition)) blockers.push("condition_not_accepted");
  if (operator.requiresSeparatedMaterial && lot.separation !== "separated") {
    blockers.push("separation_required");
  }
  if (operator.rejectsReportedContamination && lot.reportedContamination) {
    blockers.push("contamination_rejected");
  }
  // Rule 7.4: lot quantity must fit in available capacity (max - committed).
  if (lot.quantity > availableCapacityKg(operator)) blockers.push("insufficient_capacity");

  return blockers;
}
