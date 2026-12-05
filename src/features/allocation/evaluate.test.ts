import { describe, expect, it } from "vitest";
import { createDemoLots } from "@/data/demo-lots";
import { demoOperators } from "@/data/demo-operators";
import { availableCapacityKg } from "@/features/operators/operator.schema";
import type { Lot, Operator } from "@/types";
import {
  EXPIRY_DATE_TYPES,
  LOT_CATEGORIES,
  LOT_CONDITIONS,
  LOT_TYPES,
  SEPARATION_TYPES,
  ZONES,
} from "@/types/domain";
import { confirmationBlockers, evaluateLot, type LotEvaluation } from "./evaluate";
import { RULES_VERSION } from "./reasons";
import type { LotFacts } from "./rules";

const TODAY = "2026-12-05";
const NOW = new Date(`${TODAY}T15:00:00.000Z`);
const demoLots = createDemoLots(NOW);
const demoLot = (id: string): Lot => demoLots.find((lot) => lot.id === id)!;

const SOLIDARIO = "demo-op-centro-solidario";
const COMPOSTERA = "demo-op-compostera-verde";
const BIO = "demo-op-biotransformacion";

const freshFruit: LotFacts = {
  type: "food_surplus",
  category: "fruits",
  quantity: 100,
  condition: "good",
  separation: "separated",
  expiryDate: "2026-12-08",
  expiryDateType: "best_before",
  reportedContamination: false,
  humanInspection: "pending",
  location: { zone: "centro", address: "Mercado (test)" },
};

const blockersOf = (evaluation: LotEvaluation, operatorId: string) =>
  evaluation.blocked.find((b) => b.operatorId === operatorId)?.blockers ?? [];
const eligibleIds = (evaluation: LotEvaluation) => evaluation.eligible.map((e) => e.operatorId);

describe("mandatory scenarios (section 15)", () => {
  it("1. recoverable fruit is proposed for food recovery, pending inspection", () => {
    const result = evaluateLot(demoLot("demo-lot-frutas"), demoOperators, TODAY);

    expect(result.routes.food_recovery.open).toBe(true);
    expect(result.recommendation?.operatorId).toBe(SOLIDARIO);
    expect(result.recommendation?.route).toBe("food_recovery");
    // The declared condition never certifies safety.
    expect(result.recommendation?.pending).toEqual(
      expect.arrayContaining(["human_inspection_pending", "receiver_acceptance_required"]),
    );
    // Organic recovery stays available as an alternative, ranked after food recovery.
    expect(eligibleIds(result)[0]).toBe(SOLIDARIO);
    expect(eligibleIds(result)).toContain(COMPOSTERA);
    expect(result.eligible.slice(1).every((e) => e.route === "organic_recovery")).toBe(true);
  });

  it("2. an expired (use-by) product is blocked for food recovery", () => {
    const result = evaluateLot(demoLot("demo-lot-vencido"), demoOperators, TODAY);

    expect(result.routes.food_recovery.open).toBe(false);
    expect(result.routes.food_recovery.blockers).toContain("expired");
    expect(blockersOf(result, SOLIDARIO)).toContain("expired");
    // Unfit for consumption is not automatically fit for composting: nobody accepts dairy.
    expect(blockersOf(result, COMPOSTERA)).toContain("category_not_accepted");
    expect(result.recommendation).toBeNull();
  });

  it("3. separated vegetable scraps go to organic recovery", () => {
    const result = evaluateLot(demoLot("demo-lot-restos-vegetales"), demoOperators, TODAY);

    expect(blockersOf(result, SOLIDARIO)).toContain("not_food_surplus");
    expect(result.recommendation?.operatorId).toBe(COMPOSTERA);
    expect(result.recommendation?.route).toBe("organic_recovery");
  });

  it("4. a mixed lot is flagged for review and blocked where separation is required", () => {
    const result = evaluateLot(demoLot("demo-lot-mezclado"), demoOperators, TODAY);

    expect(result.reviewReasons).toContain("mixed_material_review");
    expect(blockersOf(result, COMPOSTERA)).toContain("separation_required");
    expect(result.recommendation).toBeNull();
  });

  it("5. an operator without enough capacity is blocked", () => {
    const result = evaluateLot(demoLot("demo-lot-restos-vegetales"), demoOperators, TODAY);
    // BioTransformación has 50 kg available; the lot has 300 kg.
    expect(blockersOf(result, BIO)).toContain("insufficient_capacity");
  });

  it("6. reported contamination blocks food recovery and contamination-averse operators", () => {
    const result = evaluateLot({ ...freshFruit, reportedContamination: true }, demoOperators, TODAY);

    expect(result.routes.food_recovery.blockers).toContain("contamination_reported");
    expect(blockersOf(result, SOLIDARIO)).toContain("contamination_reported");
    expect(blockersOf(result, COMPOSTERA)).toContain("contamination_rejected");
    expect(result.recommendation).toBeNull();
  });

  it("9. an operator that does not accept the lot is blocked with every reason", () => {
    const result = evaluateLot(
      { ...freshFruit, category: "prepared_food", condition: "damaged" },
      demoOperators,
      TODAY,
    );
    expect(blockersOf(result, SOLIDARIO)).toEqual(
      expect.arrayContaining(["condition_damaged", "category_not_accepted", "condition_not_accepted"]),
    );
  });
});

describe("food recovery rules (7.2)", () => {
  it("a passed best-before date does not block, but requires review", () => {
    const result = evaluateLot({ ...freshFruit, expiryDate: "2026-12-01" }, demoOperators, TODAY);
    expect(result.routes.food_recovery.blockers).not.toContain("expired");
    expect(result.reviewReasons).toContain("best_before_passed");
  });

  it("a use-by date of today is not expired yet", () => {
    const result = evaluateLot(
      { ...freshFruit, expiryDate: TODAY, expiryDateType: "use_by" },
      demoOperators,
      TODAY,
    );
    expect(result.routes.food_recovery.blockers).not.toContain("expired");
  });

  it("spoiled or damaged products are never proposed for donation", () => {
    for (const condition of ["spoiled", "damaged"] as const) {
      const result = evaluateLot({ ...freshFruit, condition }, demoOperators, TODAY);
      expect(result.routes.food_recovery.open).toBe(false);
      expect(result.eligible.every((e) => e.route !== "food_recovery")).toBe(true);
    }
  });

  it("a rejected human inspection blocks food recovery", () => {
    const result = evaluateLot({ ...freshFruit, humanInspection: "rejected" }, demoOperators, TODAY);
    expect(result.routes.food_recovery.blockers).toContain("inspection_rejected");
  });

  it("date-sensitive food without an expiry date requires review", () => {
    const result = evaluateLot(
      { ...freshFruit, category: "dairy", expiryDate: null, expiryDateType: "none" },
      demoOperators,
      TODAY,
    );
    expect(result.reviewReasons).toContain("expiry_date_missing");
  });
});

describe("operator rules (7.3)", () => {
  const compostera = demoOperators.find((op) => op.id === COMPOSTERA)!;
  const scraps: LotFacts = { ...freshFruit, type: "organic_waste", category: "vegetable_scraps" };

  it.each<[string, Partial<Operator>, string]>([
    ["inactive", { active: false }, "operator_inactive"],
    ["unconfirmed availability", { availability: "unconfirmed" }, "availability_not_confirmed"],
    ["unavailable", { availability: "unavailable" }, "availability_not_confirmed"],
    ["full", { committedKg: 1000 }, "insufficient_capacity"],
  ])("blocks an operator that is %s", (_label, patch, code) => {
    const result = evaluateLot(scraps, [{ ...compostera, ...patch }], TODAY);
    expect(result.eligible).toHaveLength(0);
    expect(blockersOf(result, COMPOSTERA)).toContain(code);
  });

  it("accepts a lot that fits exactly in the available capacity", () => {
    const exact = { ...scraps, quantity: availableCapacityKg(compostera) };
    expect(eligibleIds(evaluateLot(exact, [compostera], TODAY))).toEqual([COMPOSTERA]);
  });
});

describe("scoring and ranking (7.5)", () => {
  it("scores only eligible destinations and stamps the rules version", () => {
    const result = evaluateLot(demoLot("demo-lot-frutas"), demoOperators, TODAY);
    expect(result.rulesVersion).toBe(RULES_VERSION);
    expect(result.blocked.every((b) => !("score" in b))).toBe(true);
    for (const { score } of result.eligible) {
      expect(score.total).toBeGreaterThanOrEqual(0);
      expect(score.total).toBeLessThanOrEqual(100);
    }
  });

  it("is deterministic", () => {
    const lot = demoLot("demo-lot-frutas");
    expect(evaluateLot(lot, demoOperators, TODAY)).toEqual(evaluateLot(lot, demoOperators, TODAY));
  });

  it("ranks the closer operator first when everything else is equal", () => {
    const compostera = demoOperators.find((op) => op.id === COMPOSTERA)!;
    const near = { ...compostera, id: "near", name: "Near", zone: "centro" as const };
    const far = { ...compostera, id: "far", name: "Far", zone: "oeste" as const };
    const scraps: LotFacts = { ...freshFruit, type: "organic_waste", category: "vegetable_scraps" };
    expect(eligibleIds(evaluateLot(scraps, [far, near], TODAY))).toEqual(["near", "far"]);
  });
});

describe("safety invariants over many generated lots", () => {
  // Small deterministic PRNG so the test is reproducible.
  function* lcg(seed: number) {
    let state = seed;
    while (true) {
      state = (state * 1664525 + 1013904223) % 2 ** 32;
      yield state / 2 ** 32;
    }
  }
  const random = lcg(42);
  const pick = <T,>(items: readonly T[]) => items[Math.floor(random.next().value! * items.length)];

  const lots: LotFacts[] = Array.from({ length: 500 }, () => {
    const expiryDateType = pick(EXPIRY_DATE_TYPES);
    const offset = Math.floor(random.next().value! * 11) - 5;
    return {
      type: pick(LOT_TYPES),
      category: pick(LOT_CATEGORIES),
      quantity: Math.ceil(random.next().value! * 700),
      condition: pick(LOT_CONDITIONS),
      separation: pick(SEPARATION_TYPES),
      expiryDate:
        expiryDateType === "none" ? null : `2026-12-${String(5 + offset).padStart(2, "0")}`,
      expiryDateType,
      reportedContamination: random.next().value! < 0.2,
      humanInspection: pick(["pending", "approved", "rejected"] as const),
      location: { zone: pick(ZONES), address: "Generated" },
    };
  });

  it("never makes a destination eligible that violates a mandatory restriction", () => {
    const eligibleByRoute = { food_recovery: 0, organic_recovery: 0 };
    for (const lot of lots) {
      const result = evaluateLot(lot, demoOperators, TODAY);
      for (const destination of result.eligible) {
        eligibleByRoute[destination.route]++;
        const operator = demoOperators.find((op) => op.id === destination.operatorId)!;
        expect(lot.quantity).toBeLessThanOrEqual(availableCapacityKg(operator));
        expect(operator.acceptedCategories).toContain(lot.category);
        if (operator.requiresSeparatedMaterial) expect(lot.separation).toBe("separated");
        if (operator.rejectsReportedContamination) expect(lot.reportedContamination).toBe(false);
        if (destination.route === "food_recovery") {
          expect(lot.type).toBe("food_surplus");
          expect(lot.reportedContamination).toBe(false);
          expect(["good", "near_expiry"]).toContain(lot.condition);
          expect(lot.humanInspection).not.toBe("rejected");
          if (lot.expiryDateType === "use_by") expect(lot.expiryDate! >= TODAY).toBe(true);
        }
      }
      // Every operator is either eligible or blocked, never both or neither.
      expect(result.eligible.length + result.blocked.length).toBe(demoOperators.length);
    }
    // Guard against a vacuous pass: both routes must actually produce eligible destinations.
    expect(eligibleByRoute.food_recovery).toBeGreaterThan(0);
    expect(eligibleByRoute.organic_recovery).toBeGreaterThan(0);
  });
});

describe("confirmation re-check", () => {
  const solidario = demoOperators.find((op) => op.id === SOLIDARIO)!;

  it("refuses to confirm food recovery until inspection is approved", () => {
    expect(confirmationBlockers(freshFruit, solidario, TODAY)).toContain("human_inspection_pending");
    expect(confirmationBlockers({ ...freshFruit, humanInspection: "approved" }, solidario, TODAY)).toEqual([]);
  });

  it("refuses to confirm when capacity was taken since the evaluation", () => {
    const full = { ...solidario, committedKg: solidario.maxCapacityKg };
    expect(
      confirmationBlockers({ ...freshFruit, humanInspection: "approved" }, full, TODAY),
    ).toContain("insufficient_capacity");
  });
});
