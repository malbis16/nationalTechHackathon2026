import { describe, expect, it } from "vitest";
import { WASTE_CATEGORIES, WASTE_SUBTYPES } from "@/types/domain";
import { handlingNotesFor, subtypesOf, WASTE_CATALOG } from "./catalog";
import { wasteItemInputSchema } from "./waste-item.schema";

const phone = {
  name: "Celular",
  category: "raee",
  subtype: "mobile_phone",
  quantity: 1,
  unit: "unit",
  condition: "working",
  neighborhood: "centro",
  preferredMode: "dropoff",
} as const;

describe("waste catalog", () => {
  it("assigns every subtype to exactly one category, and every category has subtypes", () => {
    expect(Object.keys(WASTE_CATALOG).sort()).toEqual([...WASTE_SUBTYPES].sort());
    const all = WASTE_CATEGORIES.flatMap(subtypesOf);
    expect(all.sort()).toEqual([...WASTE_SUBTYPES].sort());
    for (const category of WASTE_CATEGORIES) expect(subtypesOf(category).length).toBeGreaterThan(1);
  });

  it("keeps an 'other' subtype per category pending guidance", () => {
    for (const category of WASTE_CATEGORIES) {
      expect(subtypesOf(category).some((s) => WASTE_CATALOG[s].needsGuidance)).toBe(true);
    }
  });

  it("asks to keep batteries separate", () => {
    for (const subtype of subtypesOf("batteries")) {
      expect(WASTE_CATALOG[subtype].notes).toContain("keep_batteries_separate");
    }
  });

  it("puts the hazard warning first for swollen or leaking items", () => {
    const battery = { subtype: "device_battery", condition: "swollen_or_leaking" } as const;
    expect(handlingNotesFor(battery)[0]).toBe("hazardous_condition");
    expect(handlingNotesFor({ ...battery, condition: "unknown" })).not.toContain("hazardous_condition");
  });
});

describe("waste item input (registration rules A.1–A.2)", () => {
  it("accepts a complete item", () => {
    expect(wasteItemInputSchema.safeParse(phone).success).toBe(true);
  });

  it("requires a positive quantity and a name", () => {
    expect(wasteItemInputSchema.safeParse({ ...phone, quantity: 0 }).success).toBe(false);
    expect(wasteItemInputSchema.safeParse({ ...phone, name: "  " }).success).toBe(false);
  });

  it("rejects a subtype from another category", () => {
    const result = wasteItemInputSchema.safeParse({ ...phone, category: "batteries" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["subtype"]);
  });
});
