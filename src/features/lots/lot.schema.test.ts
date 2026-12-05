import { describe, expect, it } from "vitest";
import { lotInputSchema } from "./lot.schema";

const valid = {
  type: "food_surplus",
  category: "fruits",
  quantity: 25,
  condition: "good",
  separation: "separated",
  reportedContamination: false,
  location: { zone: "centro", address: "Mercado" },
} as const;

describe("lotInputSchema (general rules 7.1)", () => {
  it("accepts a complete lot and applies defaults", () => {
    const lot = lotInputSchema.parse(valid);
    expect(lot.unit).toBe("kg");
    expect(lot.expiryDate).toBeNull();
    expect(lot.expiryDateType).toBe("none");
  });

  it.each([0, -5])("rejects non-positive quantity %d", (quantity) => {
    expect(lotInputSchema.safeParse({ ...valid, quantity }).success).toBe(false);
  });

  it.each(["category", "condition", "separation", "location"] as const)(
    "rejects a lot without %s",
    (field) => {
      const incomplete: Record<string, unknown> = { ...valid };
      delete incomplete[field];
      expect(lotInputSchema.safeParse(incomplete).success).toBe(false);
    },
  );

  it("rejects units other than kg", () => {
    expect(lotInputSchema.safeParse({ ...valid, unit: "lb" }).success).toBe(false);
  });

  it("requires expiry date and expiry type together", () => {
    expect(
      lotInputSchema.safeParse({ ...valid, expiryDate: "2026-12-10", expiryDateType: "none" }).success,
    ).toBe(false);
    expect(lotInputSchema.safeParse({ ...valid, expiryDateType: "use_by" }).success).toBe(false);
    expect(
      lotInputSchema.safeParse({ ...valid, expiryDate: "2026-12-10", expiryDateType: "use_by" }).success,
    ).toBe(true);
  });

  it("rejects an empty location address", () => {
    expect(
      lotInputSchema.safeParse({ ...valid, location: { zone: "sur", address: "  " } }).success,
    ).toBe(false);
  });
});
