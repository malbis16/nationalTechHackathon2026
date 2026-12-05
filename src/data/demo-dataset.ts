import * as requests from "@/features/requests/request.service";
import { createServiceContext } from "@/features/shared/service";
import { emptyData, type RepositoryData } from "@/lib/storage/collections";
import { createInMemoryRepository } from "@/lib/storage/memory-repository";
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

/** At `days` before `now`, at a given hour in Santa Cruz (UTC-4). */
function at(now: Date, days: number, hourLocal: number): Date {
  return new Date(daysAgo(now, days, hourLocal + 4));
}

/**
 * Simulated workspace: demo households, operators, the waste they registered and their
 * requests in every stage. Requests are created and moved through the real services, so
 * each one has a coherent history. Deterministic for a given date.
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

  const repository = createInMemoryRepository({
    ...emptyData(),
    users,
    operators: structuredClone(demoOperators),
    wasteItems,
  });
  let clock = now;
  let sequence = 0;
  const ctx = createServiceContext(repository, {
    now: () => clock,
    newId: () => `demo-${String(++sequence).padStart(3, "0")}`,
  });
  const when = (days: number, hourLocal: number) => {
    clock = at(now, days, hourLocal);
  };

  // Scenario 1: Ana asks for a pickup of her electronics; it waits for the operator.
  when(1, 10);
  await requests.createRequest(ctx, "demo-user-ana", {
    wasteItemIds: ["demo-item-01", "demo-item-02", "demo-item-03"],
    requestType: "pickup",
    operatorId: "demo-op-ecorecoleccion",
    neighborhood: "urbari",
    preferredTimeSlot: "Sábado por la mañana",
  });

  // A complete track: Rosa's button cells were received at the drop-off point.
  when(3, 15);
  const rosa = await requests.createRequest(ctx, "demo-user-rosa", {
    wasteItemIds: ["demo-item-09"],
    requestType: "dropoff",
    operatorId: "demo-op-punto-pilas",
    neighborhood: "urbari",
  });
  when(3, 18);
  await requests.acceptRequest(ctx, rosa.id);
  when(2, 9);
  await requests.scheduleRequest(ctx, rosa.id, at(now, 1, 11).toISOString(), "Entrega en el contenedor del punto.");
  when(1, 11);
  await requests.completeRequest(ctx, rosa.id, "Recepción registrada en el punto demo (comprobante simulado).");

  // Accepted and scheduled for the coming days.
  when(4, 16);
  const luis = await requests.createRequest(ctx, "demo-user-luis", {
    wasteItemIds: ["demo-item-05"],
    requestType: "dropoff",
    operatorId: "demo-op-punto-pilas",
    neighborhood: "urbari",
  });
  when(3, 10);
  await requests.acceptRequest(ctx, luis.id);
  await requests.scheduleRequest(ctx, luis.id, at(now, -2, 10).toISOString());

  // Under review by the operator.
  when(4, 9);
  const oil = await requests.createRequest(ctx, "demo-user-marco", {
    wasteItemIds: ["demo-item-12"],
    requestType: "pickup",
    operatorId: "demo-op-aceite",
    neighborhood: "plan_3000",
    notes: "Bidón de 5 litros, bien cerrado.",
  });
  when(2, 15);
  await requests.reviewRequest(ctx, oil.id);

  // Rejected with a reason: the lamps are free to be requested again.
  when(3, 12);
  const lamps = await requests.createRequest(ctx, "demo-user-marco", {
    wasteItemIds: ["demo-item-13"],
    requestType: "dropoff",
    operatorId: "demo-op-gestor-especializado",
    neighborhood: "plan_3000",
  });
  when(2, 17);
  await requests.rejectRequest(ctx, lamps.id, "Sin cupo para lámparas esta semana. Vuelve a intentarlo la próxima.");

  // Cancelled by the citizen.
  when(3, 8);
  const tablet = await requests.createRequest(ctx, "demo-user-jorge", {
    wasteItemIds: ["demo-item-08"],
    requestType: "pickup",
    operatorId: "demo-op-ecorecoleccion",
    neighborhood: "urbari",
  });
  when(2, 20);
  await requests.cancelRequest(ctx, tablet.id, "Voy a intentar repararla.");

  return repository.dump();
}
