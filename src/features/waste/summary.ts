import type { WasteItem } from "@/types";
import { WASTE_CATEGORIES, type QuantityUnit, type WasteCategory } from "@/types/domain";
import { isHazardous, WASTE_CATALOG } from "./catalog";

type Countable = Pick<WasteItem, "category" | "subtype" | "quantity" | "unit" | "condition">;

export type CategoryTotal = {
  category: WasteCategory;
  items: number;
  /** One entry per unit: quantities of different units are never added (rule A.3). */
  quantities: { unit: QuantityUnit; quantity: number }[];
};

/** Totals per category and unit, in catalog order; categories without items are left out. */
export function totalsByCategory(items: readonly Countable[]): CategoryTotal[] {
  return WASTE_CATEGORIES.flatMap((category) => {
    const ofCategory = items.filter((item) => item.category === category);
    if (ofCategory.length === 0) return [];
    const byUnit = new Map<QuantityUnit, number>();
    for (const item of ofCategory) byUnit.set(item.unit, (byUnit.get(item.unit) ?? 0) + item.quantity);
    return [
      {
        category,
        items: ofCategory.length,
        quantities: [...byUnit].map(([unit, quantity]) => ({ unit, quantity })),
      },
    ];
  });
}

/** Items that need attention before any request: hazardous ones and those without a route. */
export function attentionCounts(items: readonly Countable[]) {
  return {
    hazardous: items.filter(isHazardous).length,
    needsGuidance: items.filter((item) => WASTE_CATALOG[item.subtype].needsGuidance).length,
  };
}
