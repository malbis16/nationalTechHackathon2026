import { describe, expect, it } from "vitest";
import { demoOperators } from "@/data/demo-operators";
import { availableCapacityKg, operatorSchema } from "./operator.schema";

describe("operatorSchema and capacity (rule 7.4)", () => {
  it("computes available capacity as max - committed", () => {
    expect(availableCapacityKg({ maxCapacityKg: 500, committedKg: 150 })).toBe(350);
    expect(availableCapacityKg({ maxCapacityKg: 100, committedKg: 100 })).toBe(0);
  });

  it("rejects committed capacity above the maximum", () => {
    const op = { ...demoOperators[0], committedKg: 600 };
    expect(operatorSchema.safeParse(op).success).toBe(false);
  });

  it("requires at least one accepted category", () => {
    const op = { ...demoOperators[0], acceptedCategories: [] };
    expect(operatorSchema.safeParse(op).success).toBe(false);
  });
});
