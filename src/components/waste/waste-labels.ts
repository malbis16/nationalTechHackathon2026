import { Battery, Lightbulb, Smartphone, type LucideIcon } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { formatQuantity } from "@/lib/i18n/format";
import type { QuantityUnit, WasteCategory } from "@/types";

export const CATEGORY_ICONS: Record<WasteCategory, LucideIcon> = {
  raee: Smartphone,
  batteries: Battery,
  special: Lightbulb,
};

/** "1 unidad", "3 unidades", "1,5 litros": singular or plural unit for the quantity. */
export function quantityLabel(locale: Locale, t: Dictionary, quantity: number, unit: QuantityUnit): string {
  const one = new Intl.PluralRules(locale === "es" ? "es-BO" : "en-US").select(quantity) === "one";
  return formatQuantity(locale, quantity, one ? t.waste.unitOne[unit] : t.domain.unit[unit]);
}
