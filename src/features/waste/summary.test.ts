import { describe, expect, it } from "vitest";
import { attentionCounts, totalsByCategory } from "./summary";

const base = { condition: "unknown" } as const;

describe("waste summary", () => {
  it("totals per category and unit, never adding different units (A.3)", () => {
    const totals = totalsByCategory([
      { ...base, category: "special", subtype: "used_cooking_oil", quantity: 5, unit: "liter" },
      { ...base, category: "raee", subtype: "mobile_phone", quantity: 2, unit: "unit" },
      { ...base, category: "raee", subtype: "laptop", quantity: 1, unit: "unit" },
      { ...base, category: "raee", subtype: "small_appliance", quantity: 3.5, unit: "kg" },
      { ...base, category: "special", subtype: "fluorescent_lamp", quantity: 2, unit: "unit" },
    ]);
    expect(totals).toEqual([
      {
        category: "raee",
        items: 3,
        quantities: [
          { unit: "unit", quantity: 3 },
          { unit: "kg", quantity: 3.5 },
        ],
      },
      {
        category: "special",
        items: 2,
        quantities: [
          { unit: "liter", quantity: 5 },
          { unit: "unit", quantity: 2 },
        ],
      },
    ]);
  });

  it("counts hazardous items and items without an identified route", () => {
    expect(
      attentionCounts([
        { category: "batteries", subtype: "device_battery", quantity: 1, unit: "unit", condition: "swollen_or_leaking" },
        { ...base, category: "special", subtype: "other_special", quantity: 1, unit: "unit" },
        { ...base, category: "raee", subtype: "laptop", quantity: 1, unit: "unit" },
      ]),
    ).toEqual({ hazardous: 1, needsGuidance: 1 });
  });
});
