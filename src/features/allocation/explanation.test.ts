import { describe, expect, it } from "vitest";
import { createDemoLots } from "@/data/demo-lots";
import { demoOperators } from "@/data/demo-operators";
import { evaluateLot } from "./evaluate";
import { explainEvaluation } from "./explanation";

const TODAY = "2026-12-05";
const lots = Object.fromEntries(createDemoLots(new Date(`${TODAY}T15:00:00Z`)).map((l) => [l.id, l]));
const explain = (id: string) => explainEvaluation(evaluateLot(lots[id], demoOperators, TODAY));

describe("rule-based explanation (AI fallback)", () => {
  it("explains a food recommendation and what is still pending", () => {
    const e = explain("demo-lot-frutas");
    expect(e.totals.evaluated).toBe(demoOperators.length);
    expect(e.recommendation).toMatchObject({ operatorId: "demo-op-centro-solidario", route: "food_recovery" });
    expect(e.pending).toEqual(expect.arrayContaining(["human_inspection_pending", "receiver_acceptance_required"]));
    expect(e.closedRoutes).toEqual([]);
  });

  it("reports a closed route once, not per operator", () => {
    const e = explain("demo-lot-vencido");
    expect(e.recommendation).toBeNull();
    expect(e.closedRoutes).toEqual([{ route: "food_recovery", blockers: ["expired"] }]);
    expect(e.restrictions.some((r) => r.code === "expired")).toBe(false);
    expect(e.restrictions.find((r) => r.code === "category_not_accepted")?.count).toBeGreaterThan(0);
  });

  it("lists review reasons for flagged lots", () => {
    expect(explain("demo-lot-mezclado").review).toContain("mixed_material_review");
  });

  it("only uses data computed by the engine", () => {
    const evaluation = evaluateLot(lots["demo-lot-restos-vegetales"], demoOperators, TODAY);
    const e = explainEvaluation(evaluation);
    expect(e.recommendation?.score).toBe(evaluation.recommendation?.score.total);
    expect(e.totals.eligible).toBe(evaluation.eligible.length);
  });
});
