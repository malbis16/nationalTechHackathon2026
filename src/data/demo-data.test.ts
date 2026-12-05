import { describe, expect, it } from "vitest";
import { lotSchema } from "@/features/lots/lot.schema";
import { operatorSchema } from "@/features/operators/operator.schema";
import { createDemoLots } from "./demo-lots";
import { demoOperators } from "./demo-operators";

const now = new Date("2026-12-05T12:00:00.000Z");

describe("demo dataset (section 14)", () => {
  it("has three valid operators, all flagged as demo", () => {
    expect(demoOperators).toHaveLength(3);
    for (const op of demoOperators) {
      expect(operatorSchema.parse(op)).toEqual(op);
      expect(op.isDemo).toBe(true);
      expect(op.name).toMatch(/Demo$/);
    }
  });

  it("has four valid lots, all sourced as demo", () => {
    const lots = createDemoLots(now);
    expect(lots).toHaveLength(4);
    for (const lot of lots) {
      expect(lotSchema.parse(lot)).toEqual(lot);
      expect(lot.source).toBe("demo");
    }
  });

  it("covers the required scenarios", () => {
    const byId = Object.fromEntries(createDemoLots(now).map((lot) => [lot.id, lot]));
    const today = now.toISOString().slice(0, 10);

    expect(byId["demo-lot-frutas"].type).toBe("food_surplus");
    expect(byId["demo-lot-frutas"].expiryDate! > today).toBe(true);

    expect(byId["demo-lot-restos-vegetales"]).toMatchObject({
      type: "organic_waste",
      separation: "separated",
    });

    expect(byId["demo-lot-vencido"].expiryDateType).toBe("use_by");
    expect(byId["demo-lot-vencido"].expiryDate! < today).toBe(true);

    expect(byId["demo-lot-mezclado"]).toMatchObject({
      separation: "mixed",
      status: "pending_review",
    });
  });

  it("includes an operator with too little capacity for the vegetable scraps lot", () => {
    const scraps = createDemoLots(now).find((lot) => lot.id === "demo-lot-restos-vegetales")!;
    const bio = demoOperators.find((op) => op.id === "demo-op-biotransformacion")!;
    expect(bio.maxCapacityKg - bio.committedKg).toBeLessThan(scraps.quantity);
  });
});
