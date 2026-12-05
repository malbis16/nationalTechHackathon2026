import type { LotEvaluation } from "./evaluate";
import type { BlockCode, MatchCode, PendingCode, RouteId } from "./reasons";

/**
 * Explanation of an evaluation built only from the rules engine output (section 12,
 * contingency mode). It is language-neutral (codes); the UI translates it. The AI
 * explanation (stage 5) receives this same structure and may only rephrase it.
 */
export type RuleExplanation = {
  totals: { evaluated: number; eligible: number; blocked: number };
  recommendation: {
    operatorId: string;
    operatorName: string;
    route: RouteId;
    score: number;
    reasons: MatchCode[];
    /** Why it ranks first: food priority, or best score within its route. */
    rankedBy: "food_priority" | "best_score" | "only_option";
  } | null;
  /** What a person must still resolve before confirming. */
  pending: PendingCode[];
  /** Lot-level blockers per route, e.g. an expired product closes food recovery. */
  closedRoutes: { route: RouteId; blockers: BlockCode[] }[];
  /** How often each operator-level restriction excluded a destination. */
  restrictions: { code: BlockCode; count: number }[];
  review: PendingCode[];
};

export function explainEvaluation(evaluation: LotEvaluation): RuleExplanation {
  const { eligible, blocked, recommendation, routes } = evaluation;

  let rankedBy: NonNullable<RuleExplanation["recommendation"]>["rankedBy"] = "best_score";
  if (eligible.length === 1) rankedBy = "only_option";
  else if (
    recommendation?.route === "food_recovery" &&
    eligible.some((e) => e.route === "organic_recovery" && e.score.total > recommendation.score.total)
  ) {
    rankedBy = "food_priority";
  }

  const routeBlockers = new Set<BlockCode>(Object.values(routes).flatMap((r) => r.blockers));
  const counts = new Map<BlockCode, number>();
  for (const destination of blocked) {
    for (const code of destination.blockers) {
      if (routeBlockers.has(code)) continue; // reported once, under closedRoutes
      counts.set(code, (counts.get(code) ?? 0) + 1);
    }
  }

  return {
    totals: { evaluated: eligible.length + blocked.length, eligible: eligible.length, blocked: blocked.length },
    recommendation: recommendation && {
      operatorId: recommendation.operatorId,
      operatorName: recommendation.operatorName,
      route: recommendation.route,
      score: recommendation.score.total,
      reasons: recommendation.matches,
      rankedBy,
    },
    pending: recommendation?.pending ?? [],
    closedRoutes: Object.values(routes)
      .filter((r) => r.blockers.length > 0)
      .map((r) => ({ route: r.route, blockers: r.blockers })),
    restrictions: [...counts].map(([code, count]) => ({ code, count })).sort((a, b) => b.count - a.count),
    review: evaluation.reviewReasons,
  };
}
