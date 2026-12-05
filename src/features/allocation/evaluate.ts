import { availableCapacityKg } from "@/features/operators/operator.schema";
import type { Operator } from "@/types";
import { logisticsScore, scoreDestination, urgencyScore, type ScoreBreakdown } from "./scoring";
import { RULES_VERSION, type BlockCode, type MatchCode, type PendingCode, type RouteId } from "./reasons";
import {
  checkFoodRoute,
  checkOperator,
  checkOrganicRoute,
  routeForOperator,
  type LotFacts,
  type RouteCheck,
} from "./rules";

export type EligibleDestination = {
  operatorId: string;
  operatorName: string;
  route: RouteId;
  score: ScoreBreakdown;
  matches: MatchCode[];
  /** What a person must still resolve before this assignment can be confirmed. */
  pending: PendingCode[];
  availableCapacityKg: number;
};

export type BlockedDestination = {
  operatorId: string;
  operatorName: string;
  route: RouteId;
  /** Lot-level route blockers first, then operator-specific ones. */
  blockers: BlockCode[];
};

export type LotEvaluation = {
  rulesVersion: string;
  evaluatedOn: string;
  routes: Record<RouteId, RouteCheck>;
  /** Sorted: food recovery first (food-use priority), then by score, descending. */
  eligible: EligibleDestination[];
  blocked: BlockedDestination[];
  recommendation: EligibleDestination | null;
  /** Lot-level conditions a person should review before going ahead. */
  reviewReasons: PendingCode[];
};

/** Recovering food for people ranks above organic recovery when both are possible. */
const ROUTE_PRIORITY: Record<RouteId, number> = { food_recovery: 0, organic_recovery: 1 };

function matchesFor(lot: LotFacts, operator: Operator, urgency: number): MatchCode[] {
  const matches: MatchCode[] = ["category_accepted", "condition_accepted", "capacity_available"];
  if (lot.separation === "separated" || !operator.requiresSeparatedMaterial) matches.push("separation_ok");
  const logistics = logisticsScore(lot.location.zone, operator.zone);
  if (logistics === 100) matches.push("same_zone");
  else if (logistics >= 75) matches.push("nearby_zone");
  if (urgency >= 80) matches.push("urgent_lot");
  return matches;
}

/**
 * Deterministic evaluation of a lot against every operator (section 6.1).
 * Pure: no I/O, no randomness, `today` is injected (YYYY-MM-DD).
 */
export function evaluateLot(lot: LotFacts, operators: readonly Operator[], today: string): LotEvaluation {
  const routes: Record<RouteId, RouteCheck> = {
    food_recovery: checkFoodRoute(lot, today),
    organic_recovery: checkOrganicRoute(lot),
  };
  const urgency = urgencyScore(lot, today);

  const eligible: EligibleDestination[] = [];
  const blocked: BlockedDestination[] = [];

  for (const operator of operators) {
    const route = routeForOperator(operator.type);
    const routeCheck = routes[route];
    const blockers = [...routeCheck.blockers, ...checkOperator(lot, operator, route)];
    const base = { operatorId: operator.id, operatorName: operator.name, route };

    if (blockers.length > 0) {
      blocked.push({ ...base, blockers });
      continue;
    }
    eligible.push({
      ...base,
      score: scoreDestination(lot, operator, routeCheck.pending, today),
      matches: matchesFor(lot, operator, urgency),
      pending: routeCheck.pending,
      availableCapacityKg: availableCapacityKg(operator),
    });
  }

  eligible.sort(
    (a, b) =>
      ROUTE_PRIORITY[a.route] - ROUTE_PRIORITY[b.route] ||
      b.score.total - a.score.total ||
      b.availableCapacityKg - a.availableCapacityKg ||
      a.operatorName.localeCompare(b.operatorName),
  );

  const reviewReasons = [
    ...new Set(
      [...routes.food_recovery.pending, ...routes.organic_recovery.pending].filter(
        (code) => code === "expiry_date_missing" || code === "mixed_material_review" || code === "best_before_passed",
      ),
    ),
  ];

  return {
    rulesVersion: RULES_VERSION,
    evaluatedOn: today,
    routes,
    eligible,
    blocked,
    recommendation: eligible[0] ?? null,
    reviewReasons,
  };
}

/**
 * Re-checks a destination right before a person confirms it (section 5.2).
 * Rules may have changed since the evaluation (capacity taken, inspection result…),
 * so confirmation is always re-validated. Returns what prevents confirming; empty = ok.
 */
export function confirmationBlockers(
  lot: LotFacts,
  operator: Operator,
  today: string,
): (BlockCode | PendingCode)[] {
  const route = routeForOperator(operator.type);
  const routeCheck = route === "food_recovery" ? checkFoodRoute(lot, today) : checkOrganicRoute(lot);
  const issues: (BlockCode | PendingCode)[] = [...routeCheck.blockers, ...checkOperator(lot, operator, route)];
  // Food can only be assigned after a person approves the inspection.
  if (route === "food_recovery" && lot.humanInspection !== "approved") issues.push("human_inspection_pending");
  return issues;
}
