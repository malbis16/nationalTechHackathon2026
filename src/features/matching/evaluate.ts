import { isHazardous, WASTE_CATALOG } from "@/features/waste/catalog";
import type { DeliveryMode, Neighborhood, Operator, WasteItem } from "@/types";
import { outcomeOf, type Check } from "./checks";

export const COMPATIBILITY_LEVELS = ["compatible", "needs_confirmation", "not_compatible"] as const;
export type CompatibilityLevel = (typeof COMPATIBILITY_LEVELS)[number];

export type MatchContext = {
  mode: DeliveryMode;
  /** Where the waste is handed over: checked against pickup coverage. */
  neighborhood: Neighborhood;
};

export type MatchItem = Pick<WasteItem, "id" | "category" | "subtype" | "condition">;

export type Evaluation = {
  operator: Operator;
  level: CompatibilityLevel;
  checks: Check[];
};

/** Conditions of the destination itself, the same whatever is handed over. */
function operatorChecks(operator: Operator, { mode, neighborhood }: MatchContext): Check[] {
  const checks: Check[] = [];
  if (!operator.active) checks.push({ code: "operator_inactive" });

  if (mode === "dropoff") checks.push({ code: operator.services.dropOff ? "dropoff_offered" : "no_dropoff" });
  else {
    checks.push({ code: operator.services.pickup ? "pickup_offered" : "no_pickup" });
    // Coverage only matters for pickups; unset coverage is unknown, not "everywhere".
    if (operator.services.pickup) {
      const coverage = operator.coverageNeighborhoods;
      checks.push({
        code: !coverage ? "coverage_unknown" : coverage.includes(neighborhood) ? "in_coverage" : "outside_coverage",
      });
    }
  }

  checks.push({ code: operator.receptionConditions ? "conditions_documented" : "conditions_undocumented" });

  const availability = {
    available: "available",
    limited: "availability_limited",
    unknown: "availability_unknown",
    unavailable: "operator_unavailable",
  } as const;
  checks.push({ code: availability[operator.availability] });
  return checks;
}

/** Whether the destination takes this particular item (rules 4.B, 4.E and A.4). */
function itemChecks(operator: Operator, item: MatchItem): Check[] {
  const itemId = item.id;
  // No identified management route: never matched automatically.
  if (WASTE_CATALOG[item.subtype].needsGuidance) return [{ code: "needs_guidance", itemId }];
  if (!operator.acceptedCategories.includes(item.category)) return [{ code: "category_not_accepted", itemId }];

  const checks: Check[] = [{ code: "category_accepted", itemId }];
  const listed = operator.acceptedSubtypes.filter((s) => WASTE_CATALOG[s].category === item.category);
  checks.push({
    code: operator.acceptedSubtypes.includes(item.subtype)
      ? "subtype_accepted"
      : listed.length === 0
        ? "subtype_unconfirmed" // Accepts the category without saying which subtypes.
        : "subtype_not_accepted",
    itemId,
  });
  // A swollen or leaking battery only goes where that is explicitly accepted.
  if (isHazardous(item)) {
    checks.push({ code: operator.acceptsDamagedBatteries ? "damaged_accepted" : "hazardous_not_accepted", itemId });
  }
  return checks;
}

export function levelOf(checks: readonly Check[]): CompatibilityLevel {
  const outcomes = checks.map(outcomeOf);
  if (outcomes.includes("fail")) return "not_compatible";
  if (outcomes.includes("pending")) return "needs_confirmation";
  return "compatible";
}

/** Can this destination receive all these items in this way? */
export function evaluateOperator(operator: Operator, items: readonly MatchItem[], context: MatchContext): Evaluation {
  const checks = [...items.flatMap((item) => itemChecks(operator, item)), ...operatorChecks(operator, context)];
  return { operator, level: levelOf(checks), checks };
}

const pendingCount = (e: Evaluation) => e.checks.filter((c) => outcomeOf(c) === "pending").length;

/**
 * Every destination, ranked by compatibility level (no numeric score): compatible first,
 * then those needing fewer confirmations, then the rest; ties by name.
 */
export function rankDestinations(
  operators: readonly Operator[],
  items: readonly MatchItem[],
  context: MatchContext,
): Evaluation[] {
  return operators
    .map((operator) => evaluateOperator(operator, items, context))
    .toSorted(
      (a, b) =>
        COMPATIBILITY_LEVELS.indexOf(a.level) - COMPATIBILITY_LEVELS.indexOf(b.level) ||
        pendingCount(a) - pendingCount(b) ||
        a.operator.name.localeCompare(b.operator.name),
    );
}
