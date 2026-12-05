import type { QuantityUnit, WasteCategory, WasteCondition, WasteSubtype } from "@/types/domain";

/**
 * Handling notes shown to the citizen. They never ask to open, dismantle or repair
 * anything (safety rules, section 4.E). Labels live in the `handling` dictionary section.
 */
export const HANDLING_NOTES = [
  "erase_personal_data",
  "do_not_open",
  "keep_batteries_separate",
  "hazardous_condition",
  "do_not_break_lamp",
  "closed_container",
  "needs_guidance",
] as const;
export type HandlingNote = (typeof HANDLING_NOTES)[number];

export type SubtypeInfo = {
  category: WasteCategory;
  /** Unit proposed by the form; the citizen may choose another one. */
  defaultUnit: QuantityUnit;
  notes: readonly HandlingNote[];
  /**
   * No identified management route: the item is registered but stays pending guidance
   * and is never matched automatically (registration rule A.4).
   */
  needsGuidance?: true;
};

export const WASTE_CATALOG: Record<WasteSubtype, SubtypeInfo> = {
  mobile_phone: { category: "raee", defaultUnit: "unit", notes: ["erase_personal_data", "do_not_open"] },
  laptop: { category: "raee", defaultUnit: "unit", notes: ["erase_personal_data", "do_not_open"] },
  tablet: { category: "raee", defaultUnit: "unit", notes: ["erase_personal_data", "do_not_open"] },
  peripheral: { category: "raee", defaultUnit: "unit", notes: [] },
  charger_cable: { category: "raee", defaultUnit: "unit", notes: [] },
  small_appliance: { category: "raee", defaultUnit: "unit", notes: ["do_not_open"] },
  other_raee: { category: "raee", defaultUnit: "unit", notes: ["needs_guidance"], needsGuidance: true },

  household_battery: { category: "batteries", defaultUnit: "unit", notes: ["keep_batteries_separate"] },
  button_cell: { category: "batteries", defaultUnit: "unit", notes: ["keep_batteries_separate"] },
  device_battery: {
    category: "batteries",
    defaultUnit: "unit",
    notes: ["keep_batteries_separate", "do_not_open"],
  },
  other_battery: {
    category: "batteries",
    defaultUnit: "unit",
    notes: ["keep_batteries_separate", "needs_guidance"],
    needsGuidance: true,
  },

  fluorescent_lamp: { category: "special", defaultUnit: "unit", notes: ["do_not_break_lamp"] },
  ink_cartridge: { category: "special", defaultUnit: "unit", notes: [] },
  used_cooking_oil: { category: "special", defaultUnit: "liter", notes: ["closed_container"] },
  other_special: { category: "special", defaultUnit: "unit", notes: ["needs_guidance"], needsGuidance: true },
};

export const subtypesOf = (category: WasteCategory): WasteSubtype[] =>
  (Object.keys(WASTE_CATALOG) as WasteSubtype[]).filter((subtype) => WASTE_CATALOG[subtype].category === category);

export const belongsTo = (subtype: WasteSubtype, category: WasteCategory) =>
  WASTE_CATALOG[subtype].category === category;

/**
 * A swollen, leaking or otherwise hazardous item: needs specialized guidance, is never
 * grouped with ordinary waste and only goes to operators that explicitly accept it.
 */
export const isHazardous = (item: { condition: WasteCondition }) => item.condition === "swollen_or_leaking";

/** Notes for a registered item: those of its subtype, plus the hazard warning when it applies. */
export function handlingNotesFor(item: { subtype: WasteSubtype; condition: WasteCondition }): HandlingNote[] {
  const notes = [...WASTE_CATALOG[item.subtype].notes];
  if (isHazardous(item)) notes.unshift("hazardous_condition");
  return notes;
}
