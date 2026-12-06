/**
 * Environmental impact, computed from the citizen's deliveries.
 * Every number comes from these fixed rules (never from the AI): the AI only puts them
 * into words. The factors are reference estimates, shown as such in the app.
 */
import type { WasteKey } from "./data";
import type { Lang } from "./i18n";
import type { Delivery, DeliveryStatus } from "./tracking";

/* ---------------------------------------------------------------------------
 * Reference factors
 * ------------------------------------------------------------------------- */

/** Reference figure used by environmental campaigns: 1 L of used oil can pollute up to 1,000 L of water. */
export const WATER_LITERS_PER_OIL_LITER = 1000;

/** What each kind of waste keeps out of the soil and water. */
export const WASTE_HAZARD: Record<WasteKey, string> = {
  pilas: "zinc, manganeso o litio",
  electronicos: "plomo y otros metales pesados",
  focos: "mercurio",
  aceite: "grasas que tapan el alcantarillado",
};

/* ---------------------------------------------------------------------------
 * Deliveries → amounts
 * ------------------------------------------------------------------------- */

const WASTE_BY_FORM_LABEL: Record<string, WasteKey> = {
  "Pilas y baterías": "pilas",
  "Aparatos electrónicos": "electronicos",
  "Focos / fluorescentes": "focos",
  "Aceite usado de cocina": "aceite",
};

export function wasteKeyOf(wasteType: string): WasteKey | null {
  return WASTE_BY_FORM_LABEL[wasteType] ?? null;
}

export type Amount = { value: number; unit: "litros" | "unidades" };

const MAX_LITERS = 100;
const MAX_UNITS = 200;

/**
 * Reads the free-text quantity: "1,5 L", "500 ml", "12 pilas", "2 celulares y 1 cargador".
 * Oil is counted in liters, everything else in units. With no number, it counts as 1.
 */
export function parseAmount(waste: WasteKey, quantity: string): Amount {
  const matches = [...quantity.toLowerCase().matchAll(/(\d+(?:[.,]\d+)?)\s*(?:(ml|mililitros?|cc|lts?|litros?|l)(?![a-z]))?/g)];
  if (waste === "aceite") {
    let liters = 0;
    for (const [, num, unit] of matches) {
      const value = Number(num.replace(",", "."));
      liters += unit && /^(ml|mililitro|cc)/.test(unit) ? value / 1000 : value;
    }
    return { value: round1(Math.min(MAX_LITERS, liters > 0 ? liters : 1)), unit: "litros" };
  }
  const units = matches.reduce((sum, [, num]) => sum + Math.round(Number(num.replace(",", "."))), 0);
  return { value: Math.min(MAX_UNITS, units > 0 ? units : 1), unit: "unidades" };
}

const CONFIRMED: DeliveryStatus[] = ["received", "collected", "handed_to_manager"];

/** When the waste left the citizen's hands (received at the point or collected), or null. */
export function confirmedAt(delivery: Delivery): string | null {
  if (delivery.status === "cancelled") return null;
  return delivery.history.find((event) => CONFIRMED.includes(event.status))?.at ?? null;
}

export type DeliveryImpact = {
  code: string;
  waste: WasteKey;
  amount: Amount;
  hazardous: boolean;
  barrio: string;
  confirmedAt: string;
  demo: boolean;
  /** Liters of water protected (oil only). */
  waterLiters: number;
};

/** The impact of a confirmed delivery, or null if it still has not been handed over. */
export function impactOf(delivery: Delivery): DeliveryImpact | null {
  const at = confirmedAt(delivery);
  const waste = wasteKeyOf(delivery.wasteType);
  if (!at || !waste) return null;
  const amount = parseAmount(waste, delivery.quantity);
  return {
    code: delivery.code,
    waste,
    amount,
    hazardous: delivery.hazardous,
    barrio: delivery.barrio,
    confirmedAt: at,
    demo: delivery.demo,
    waterLiters: waste === "aceite" ? Math.round(amount.value * WATER_LITERS_PER_OIL_LITER) : 0,
  };
}

/* ---------------------------------------------------------------------------
 * Messages (the fallback when the AI is not there, and its reference)
 * ------------------------------------------------------------------------- */

export function formatNumber(value: number, lang: Lang = "es"): string {
  const [int, dec] = round1(value).toString().split(".");
  const [thousands, decimal] = lang === "en" ? [",", "."] : [".", ","];
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, thousands) + (dec ? `${decimal}${dec}` : "");
}

export type DeliveryFacts = Pick<DeliveryImpact, "waste" | "amount" | "hazardous" | "barrio" | "waterLiters">;

/** What each waste releases, in English (same facts as WASTE_HAZARD). */
const WASTE_HAZARD_EN: Record<WasteKey, string> = {
  pilas: "zinc, manganese or lithium",
  electronicos: "lead and other heavy metals",
  focos: "mercury",
  aceite: "fats that clog the sewers",
};

export function deliveryMessage(f: DeliveryFacts, lang: Lang = "es"): string {
  const n = f.amount.value;
  const num = (value: number) => formatNumber(value, lang);
  const plural = (count: number, one: string, many: string) => `${num(count)} ${count === 1 ? one : many}`;
  if (lang === "en") {
    switch (f.waste) {
      case "aceite":
        return `Handing in ${num(n)} L of oil avoids polluting up to ${num(f.waterLiters)} liters of water and protects the sewers of ${f.barrio}.`;
      case "pilas":
        return (
          `Separating ${plural(n, "battery", "batteries")} keeps metals like ${WASTE_HAZARD_EN.pilas} out of the soil and the waterways of Santa Cruz.` +
          (f.hazardous ? " Saying the battery is damaged prevents a bigger risk." : "")
        );
      case "electronicos":
        return `By handing ${plural(n, "device", "devices")} to an authorized manager, its parts can be recovered and ${WASTE_HAZARD_EN.electronicos} stay out of the environment.`;
      case "focos":
        return `Handing in ${plural(n, "bulb", "bulbs")} keeps its ${WASTE_HAZARD_EN.focos} from being released when it breaks in the regular trash.`;
    }
  }
  switch (f.waste) {
    case "aceite":
      return `Entregar ${num(n)} L de aceite evita contaminar hasta ${num(f.waterLiters)} litros de agua y protege el alcantarillado de ${f.barrio}.`;
    case "pilas":
      return (
        `Separar ${plural(n, "pila o batería", "pilas o baterías")} evita que metales como ${WASTE_HAZARD.pilas} lleguen al suelo o a los cursos de agua de Santa Cruz.` +
        (f.hazardous ? " Avisar que la batería está dañada previene un riesgo mayor." : "")
      );
    case "electronicos":
      return `Al entregar ${plural(n, "aparato", "aparatos")} a un gestor autorizado, sus componentes pueden recuperarse y se evita liberar ${WASTE_HAZARD.electronicos} al ambiente.`;
    case "focos":
      return `Entregar ${plural(n, "foco", "focos")} evita que su ${WASTE_HAZARD.focos} se libere al romperse en la basura común.`;
  }
}

/** The numbers a message may mention: anything else in an AI text is a made-up figure. */
export function allowedNumbers(facts: Record<string, unknown>): Set<string> {
  const out = new Set<string>();
  const add = (value: unknown) => {
    if (typeof value === "number") out.add(digits(formatNumber(value)));
    else if (typeof value === "object" && value !== null) Object.values(value).forEach(add);
  };
  add(facts);
  return out;
}

const digits = (text: string) => text.replace(/\D/g, "");

/** True when every number in the text is one of the given facts. */
export function usesOnlyFacts(text: string, allowed: Set<string>): boolean {
  return [...text.matchAll(/\d[\d.,]*/g)].every(([n]) => allowed.has(digits(n.replace(/[.,]$/, ""))));
}

function round1(value: number) {
  return Math.round(value * 10) / 10;
}
