import type { Lot } from "@/types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** YYYY-MM-DD for `now` shifted by `days` (UTC). */
function isoDate(now: Date, days: number): string {
  return new Date(now.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Fictitious lots for the demo (section 14). Dates are relative to `now`, so the
 * expired product stays expired and the fruit surplus stays within date whenever
 * the demo is reset.
 */
export function createDemoLots(now: Date): Lot[] {
  const timestamp = now.toISOString();
  const base = {
    unit: "kg",
    source: "demo",
    createdAt: timestamp,
    updatedAt: timestamp,
  } as const;

  return [
    {
      ...base,
      id: "demo-lot-frutas",
      type: "food_surplus",
      category: "fruits",
      quantity: 120,
      condition: "good",
      separation: "separated",
      expiryDate: isoDate(now, 3),
      expiryDateType: "best_before",
      reportedContamination: false,
      description:
        "Cajas de mandarina y banana con buena apariencia, excedente del día. Potencialmente recuperables.",
      location: { zone: "centro", address: "Mercado Los Pozos (demo)" },
      status: "draft",
      humanInspection: "pending",
    },
    {
      ...base,
      id: "demo-lot-restos-vegetales",
      type: "organic_waste",
      category: "vegetable_scraps",
      quantity: 300,
      condition: "damaged",
      separation: "separated",
      expiryDate: null,
      expiryDateType: "none",
      reportedContamination: false,
      description: "Restos vegetales separados en origen: hojas, cáscaras y verduras no comercializables.",
      location: { zone: "sur", address: "Mercado Abasto (demo)" },
      status: "draft",
      humanInspection: "not_required",
    },
    {
      ...base,
      id: "demo-lot-vencido",
      type: "food_surplus",
      category: "dairy",
      quantity: 40,
      condition: "good",
      separation: "separated",
      expiryDate: isoDate(now, -2),
      expiryDateType: "use_by",
      reportedContamination: false,
      description: "Yogures en envase cerrado con fecha de vencimiento superada hace dos días.",
      location: { zone: "norte", address: "Supermercado Equipetrol (demo)" },
      status: "draft",
      humanInspection: "pending",
    },
    {
      ...base,
      id: "demo-lot-mezclado",
      type: "organic_waste",
      category: "mixed_organic",
      quantity: 180,
      condition: "damaged",
      separation: "mixed",
      expiryDate: null,
      expiryDateType: "none",
      reportedContamination: false,
      description:
        "Restos de cocina mezclados con posibles envases plásticos. No se confirmó la separación.",
      location: { zone: "este", address: "Restaurante zona Este (demo)" },
      status: "pending_review",
      humanInspection: "pending",
    },
  ];
}
