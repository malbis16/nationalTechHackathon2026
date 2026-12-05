import { describe, expect, it } from "vitest";
import { demoOperators } from "@/data/demo-operators";
import type { LotFacts } from "./rules";
import {
  capacityScore,
  compatibilityScore,
  logisticsScore,
  SCORING_WEIGHTS,
  scoreDestination,
  urgencyScore,
} from "./scoring";

const TODAY = "2026-12-05";
const compostera = demoOperators.find((op) => op.id === "demo-op-compostera-verde")!; // 1000 max, 400 committed

const lot: LotFacts = {
  type: "organic_waste",
  category: "vegetable_scraps",
  quantity: 300,
  condition: "damaged",
  separation: "separated",
  expiryDate: null,
  expiryDateType: "none",
  reportedContamination: false,
  humanInspection: "not_required",
  location: { zone: "sur", address: "Test" },
};

describe("scoring (rule 7.5)", () => {
  it("weights add up to 1", () => {
    const sum = Object.values(SCORING_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1);
  });

  it("applies Score = 0.40C + 0.25K + 0.20U + 0.15L", () => {
    const score = scoreDestination(lot, compostera, [], TODAY);
    // C=100, K=(600-300)/1000=30, U=70 (damaged), L=100 (same zone).
    expect(score).toEqual({ compatibility: 100, capacity: 30, urgency: 70, logistics: 100, total: 76.5 });
  });

  it("penalises compatibility for unresolved conditions, never below 0", () => {
    expect(compatibilityScore([])).toBe(100);
    expect(compatibilityScore(["human_inspection_pending"])).toBe(85);
    expect(
      compatibilityScore([
        "human_inspection_pending",
        "best_before_passed",
        "expiry_date_missing",
        "mixed_material_review",
        "mixed_material_review",
        "mixed_material_review",
      ]),
    ).toBe(0);
  });

  it("measures capacity headroom left after the lot", () => {
    expect(capacityScore(600, compostera)).toBe(0);
    expect(capacityScore(0, compostera)).toBe(60);
    expect(capacityScore(10, { ...compostera, maxCapacityKg: 0, committedKg: 0 })).toBe(0);
  });

  it("raises urgency as the date approaches", () => {
    const food: LotFacts = { ...lot, condition: "good", expiryDateType: "best_before" };
    expect(urgencyScore({ ...food, expiryDate: "2026-12-30" }, TODAY)).toBe(40);
    expect(urgencyScore({ ...food, expiryDate: "2026-12-10" }, TODAY)).toBe(65);
    expect(urgencyScore({ ...food, expiryDate: "2026-12-07" }, TODAY)).toBe(85);
    expect(urgencyScore({ ...food, expiryDate: "2026-12-06" }, TODAY)).toBe(100);
  });

  it("scores logistics by zone proximity", () => {
    expect(logisticsScore("norte", "norte")).toBe(100);
    expect(logisticsScore("centro", "este")).toBe(75);
    expect(logisticsScore("norte", "este")).toBe(55);
    expect(logisticsScore("norte", "sur")).toBe(30);
  });
});
