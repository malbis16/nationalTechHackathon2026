import { availableCapacityKg } from "@/features/operators/operator.schema";
import type { LotCondition, Operator, Zone } from "@/types";
import { daysBetween } from "@/lib/utils/dates";
import type { PendingCode } from "./reasons";
import type { LotFacts } from "./rules";

/**
 * Initial design weights (rule 7.5). They are NOT validated with real operators
 * and are kept as parameters so they can be tuned later.
 */
export const SCORING_WEIGHTS = {
  compatibility: 0.4,
  capacity: 0.25,
  urgency: 0.2,
  logistics: 0.15,
} as const;

export type ScoreBreakdown = {
  /** C — how cleanly the lot fits the destination (0–100). */
  compatibility: number;
  /** K — capacity headroom left after taking the lot (0–100). */
  capacity: number;
  /** U — how soon the lot must be moved (0–100). */
  urgency: number;
  /** L — logistic convenience between zones (0–100). */
  logistics: number;
  /** 0.40C + 0.25K + 0.20U + 0.15L, rounded to one decimal. */
  total: number;
};

const clamp = (value: number) => Math.min(100, Math.max(0, value));
const round1 = (value: number) => Math.round(value * 10) / 10;

/** Penalties on compatibility for conditions a person still has to resolve. */
const COMPATIBILITY_PENALTIES: Partial<Record<PendingCode, number>> = {
  human_inspection_pending: 15,
  best_before_passed: 20,
  expiry_date_missing: 15,
  mixed_material_review: 20,
};

export function compatibilityScore(pending: readonly PendingCode[]): number {
  return clamp(100 - pending.reduce((sum, code) => sum + (COMPATIBILITY_PENALTIES[code] ?? 0), 0));
}

/** Share of the operator's total capacity still free after receiving the lot. */
export function capacityScore(quantityKg: number, operator: Operator): number {
  if (operator.maxCapacityKg <= 0) return 0;
  return clamp(((availableCapacityKg(operator) - quantityKg) / operator.maxCapacityKg) * 100);
}

const CONDITION_URGENCY: Record<LotCondition, number> = {
  good: 40,
  near_expiry: 80,
  damaged: 70,
  spoiled: 90,
};

/** Closer dates and worse conditions mean the lot must be moved sooner. */
export function urgencyScore(lot: LotFacts, today: string): number {
  let urgency = CONDITION_URGENCY[lot.condition];
  if (lot.expiryDate) {
    const days = daysBetween(today, lot.expiryDate);
    const dateUrgency = days <= 1 ? 100 : days <= 3 ? 85 : days <= 7 ? 65 : 30;
    urgency = Math.max(urgency, dateUrgency);
  }
  return urgency;
}

/** Opposite zones are the farthest apart; centro is adjacent to every zone. */
const OPPOSITE: Partial<Record<Zone, Zone>> = { norte: "sur", sur: "norte", este: "oeste", oeste: "este" };

export function logisticsScore(from: Zone, to: Zone): number {
  if (from === to) return 100;
  if (from === "centro" || to === "centro") return 75;
  if (OPPOSITE[from] === to) return 30;
  return 55;
}

/** Scores an ELIGIBLE destination. Never call it for a blocked one. */
export function scoreDestination(
  lot: LotFacts,
  operator: Operator,
  pending: readonly PendingCode[],
  today: string,
): ScoreBreakdown {
  const compatibility = compatibilityScore(pending);
  const capacity = round1(capacityScore(lot.quantity, operator));
  const urgency = urgencyScore(lot, today);
  const logistics = logisticsScore(lot.location.zone, operator.zone);
  const total = round1(
    SCORING_WEIGHTS.compatibility * compatibility +
      SCORING_WEIGHTS.capacity * capacity +
      SCORING_WEIGHTS.urgency * urgency +
      SCORING_WEIGHTS.logistics * logistics,
  );
  return { compatibility, capacity, urgency, logistics, total };
}
