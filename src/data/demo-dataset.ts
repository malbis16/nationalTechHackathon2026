import { emptyData, type RepositoryData } from "@/lib/storage/collections";
import type { WasteItem, WasteItemInput } from "@/types";
import { demoOperators } from "./demo-operators";
import { demoHouseholds } from "./demo-users";

const DAY_MS = 24 * 60 * 60 * 1000;

/** `days` before `now`, at a fixed UTC hour (13:00 UTC = 09:00 in Santa Cruz). */
function daysAgo(now: Date, days: number, hourUtc = 13): string {
  const date = new Date(now);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return new Date(date.getTime() - days * DAY_MS).toISOString();
}

type DemoItem = [userId: string, daysAgo: number, input: WasteItemInput];

/** What each demo household has at home. Items cover the three demo scenarios (section 7). */
const DEMO_ITEMS: DemoItem[] = [
  // Scenario 1: one household with electronic waste.
  ["demo-user-ana", 6, item("Laptop que no enciende", "raee", "laptop", 1, "unit", "damaged", "pickup")],
  ["demo-user-ana", 6, item("Celulares antiguos", "raee", "mobile_phone", 2, "unit", "unknown", "pickup")],
  ["demo-user-ana", 6, item("Cargadores", "raee", "charger_cable", 3, "unit", "working", "pickup")],
  // Scenario 2: neighbors of the same zone with compatible small RAEE and batteries.
  ["demo-user-luis", 5, item("Celulares", "raee", "mobile_phone", 2, "unit", "damaged", "pickup")],
  ["demo-user-luis", 5, item("Pilas AA usadas", "batteries", "household_battery", 12, "unit", "unknown", "dropoff")],
  ["demo-user-carla", 4, item("Laptop antigua", "raee", "laptop", 1, "unit", "working", "pickup")],
  ["demo-user-jorge", 4, item("Cargadores y cables", "raee", "charger_cable", 2, "unit", "unknown", "pickup")],
  ["demo-user-jorge", 3, item("Tablet con pantalla rota", "raee", "tablet", 1, "unit", "damaged", "pickup")],
  ["demo-user-rosa", 3, item("Pilas de reloj", "batteries", "button_cell", 6, "unit", "unknown", "dropoff")],
  ["demo-user-rosa", 2, item("Teclado", "raee", "peripheral", 1, "unit", "working", "pickup")],
  // Scenario 3: a swollen battery that must be restricted.
  [
    "demo-user-carla",
    2,
    item("Batería de celular hinchada", "batteries", "device_battery", 1, "unit", "swollen_or_leaking", "dropoff"),
  ],
  // Other special waste, including one without an identified route.
  ["demo-user-marco", 5, item("Aceite de cocina usado", "special", "used_cooking_oil", 5, "liter", "unknown", "pickup")],
  ["demo-user-marco", 4, item("Tubos fluorescentes", "special", "fluorescent_lamp", 2, "unit", "working", "dropoff")],
  ["demo-user-marco", 1, item("Termómetro de mercurio", "special", "other_special", 1, "unit", "damaged", "dropoff")],
];

function item(
  name: string,
  category: WasteItemInput["category"],
  subtype: WasteItemInput["subtype"],
  quantity: number,
  unit: WasteItemInput["unit"],
  condition: WasteItemInput["condition"],
  preferredMode: WasteItemInput["preferredMode"],
): WasteItemInput {
  // The neighborhood is filled in from the household below.
  return { name, category, subtype, quantity, unit, condition, preferredMode, neighborhood: "centro" };
}

/**
 * Simulated workspace: demo households, operators and the waste they registered.
 * Deterministic for a given date (ids follow the list order). Requests and groups are
 * added by later stages through the real services.
 */
export async function buildDemoDataset(now: Date): Promise<RepositoryData> {
  const users = demoHouseholds(daysAgo(now, 10));
  const wasteItems: WasteItem[] = DEMO_ITEMS.map(([userId, days, input], index) => {
    const createdAt = daysAgo(now, days);
    const household = users.find((user) => user.id === userId)!;
    return {
      ...input,
      neighborhood: household.neighborhood,
      id: `demo-item-${String(index + 1).padStart(2, "0")}`,
      userId,
      status: "available",
      source: "demo",
      createdAt,
      updatedAt: createdAt,
    };
  });
  return { ...emptyData(), users, operators: structuredClone(demoOperators), wasteItems };
}
