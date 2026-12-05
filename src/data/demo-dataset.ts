import {
  confirmAssignment,
  evaluateAndPropose,
} from "@/features/allocation/allocation.service";
import { cancelLot, recordInspection, registerLot } from "@/features/lots/lot.service";
import { createServiceContext } from "@/features/shared/service";
import {
  recordOperatorRejection,
  recordProcessing,
  recordReception,
} from "@/features/tracking/tracking.service";
import { createInMemoryRepository, type RepositoryData } from "@/lib/storage/memory-repository";
import type { LotInput } from "@/types";
import { createDemoLots } from "./demo-lots";
import { demoOperators } from "./demo-operators";

const DAY_MS = 24 * 60 * 60 * 1000;

const SOLIDARIO = "demo-op-centro-solidario";
const COMPOSTERA = "demo-op-compostera-verde";
const BIO = "demo-op-biotransformacion";

/** `days` before `now`, at a fixed UTC hour (13:00 UTC = 09:00 in Santa Cruz). */
function daysAgo(now: Date, days: number, hourUtc = 13): Date {
  const date = new Date(now);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return new Date(date.getTime() - days * DAY_MS);
}

const isoDate = (date: Date, plusDays = 0) =>
  new Date(date.getTime() + plusDays * DAY_MS).toISOString().slice(0, 10);

/**
 * Builds the whole demo dataset (section 14). The lots with history are produced by
 * replaying the REAL services on an in-memory store, so statuses, events, assignments,
 * scores and reserved capacity are exactly what the platform would have recorded.
 * Everything is fictitious and flagged as demo.
 */
export async function buildDemoDataset(now: Date): Promise<RepositoryData> {
  const base = createDemoLots(now);
  const repository = createInMemoryRepository({
    lots: base,
    // Replay starts from zero committed capacity; the history fills it in.
    operators: demoOperators.map((op) => ({ ...op, committedKg: 0 })),
    events: base.map((lot) => ({
      id: `demo-ev-${lot.id}`,
      lotId: lot.id,
      previousStatus: null,
      newStatus: lot.status,
      action: "registered" as const,
      note: "",
      createdAt: lot.createdAt,
    })),
  });

  let clock = now;
  let sequence = 0;
  const ctx = createServiceContext(repository, {
    now: () => clock,
    newId: () => `demo-${String(++sequence).padStart(4, "0")}`,
  });
  const step = (days: number, hourUtc?: number) => {
    clock = daysAgo(now, days, hourUtc);
  };

  const register = async (input: Omit<LotInput, "unit">) => registerLot(ctx, { ...input, unit: "kg" }, "demo");

  /** Register → evaluate → (inspect) → confirm, all on the same day. */
  async function assign(days: number, input: Omit<LotInput, "unit">, operatorId: string, inspect = false) {
    step(days, 12);
    const lot = await register(input);
    step(days, 13);
    await evaluateAndPropose(ctx, lot.id);
    if (inspect) await recordInspection(ctx, lot.id, "approved", "Revisión visual en origen (demo).");
    step(days, 15);
    // Demo reviewer acknowledges flagged data (e.g. mixed material) before confirming.
    return confirmAssignment(ctx, lot.id, operatorId, { reviewAcknowledged: true });
  }

  // 1. Bread surplus: processed, with a partial loss (scenario 10).
  {
    const at = daysAgo(now, 6);
    const a = await assign(6, {
      type: "food_surplus",
      category: "bakery",
      quantity: 60,
      condition: "good",
      separation: "separated",
      expiryDate: isoDate(at, 1),
      expiryDateType: "best_before",
      reportedContamination: false,
      description: "Pan del día en bolsas cerradas, excedente de panadería.",
      location: { zone: "centro", address: "Panadería La Espiga (demo)" },
    }, SOLIDARIO, true);
    step(5, 14);
    await recordReception(ctx, a.id, 60, "Recibido completo.");
    step(4, 16);
    await recordProcessing(ctx, a.id, 55, "5 kg descartados en la clasificación.");
  }

  // 2. Vegetables: assigned to food recovery, waiting for delivery.
  {
    const at = daysAgo(now, 1);
    await assign(1, {
      type: "food_surplus",
      category: "vegetables",
      quantity: 90,
      condition: "good",
      separation: "separated",
      expiryDate: isoDate(at, 4),
      expiryDateType: "best_before",
      reportedContamination: false,
      description: "Zanahorias y zapallo en buen estado, sobrante de puesto mayorista.",
      location: { zone: "sur", address: "Mercado Abasto, pasillo 4 (demo)" },
    }, SOLIDARIO, true);
  }

  // 3. Garden waste: received with less weight than assigned.
  {
    const a = await assign(5, {
      type: "organic_waste",
      category: "garden_waste",
      quantity: 250,
      condition: "good",
      separation: "separated",
      expiryDate: null,
      expiryDateType: "none",
      reportedContamination: false,
      description: "Ramas y hojas de poda de áreas verdes.",
      location: { zone: "sur", address: "Parque Urbano (demo)" },
    }, COMPOSTERA);
    step(4, 14);
    await recordReception(ctx, a.id, 240, "Pesaje en planta: 240 kg.");
  }

  // 4. Vegetable scraps: fully processed by composting.
  {
    const a = await assign(8, {
      type: "organic_waste",
      category: "vegetable_scraps",
      quantity: 160,
      condition: "damaged",
      separation: "separated",
      expiryDate: null,
      expiryDateType: "none",
      reportedContamination: false,
      description: "Cáscaras y hojas separadas en origen.",
      location: { zone: "sur", address: "Mercado La Ramada (demo)" },
    }, COMPOSTERA);
    step(7, 14);
    await recordReception(ctx, a.id, 160);
    step(3, 16);
    await recordProcessing(ctx, a.id, 160, "Ingresó a pila de compostaje.");
  }

  // 5. Prepared food leftovers: processed by organic recovery, partially.
  {
    const a = await assign(4, {
      type: "organic_waste",
      category: "prepared_food",
      quantity: 120,
      condition: "spoiled",
      separation: "mixed",
      expiryDate: null,
      expiryDateType: "none",
      reportedContamination: false,
      description: "Restos de comida de comedor universitario.",
      location: { zone: "norte", address: "Comedor universitario (demo)" },
    }, BIO);
    step(3, 14);
    await recordReception(ctx, a.id, 120);
    step(2, 16);
    await recordProcessing(ctx, a.id, 100, "20 kg con envases no aptos.");
  }

  // 6. Fruit peels: assigned to organic recovery.
  await assign(2, {
    type: "organic_waste",
    category: "fruits",
    quantity: 80,
    condition: "damaged",
    separation: "separated",
    expiryDate: null,
    expiryDateType: "none",
    reportedContamination: false,
    description: "Cáscaras de fruta de juguería.",
    location: { zone: "norte", address: "Juguería Equipetrol (demo)" },
  }, BIO);

  // 7. Rejected by the operator after confirmation (scenario 9): capacity released.
  {
    const a = await assign(3, {
      type: "organic_waste",
      category: "vegetables",
      quantity: 200,
      condition: "damaged",
      separation: "separated",
      expiryDate: null,
      expiryDateType: "none",
      reportedContamination: false,
      description: "Verduras no comercializables de feria.",
      location: { zone: "este", address: "Feria Barrio Lindo (demo)" },
    }, COMPOSTERA);
    step(2, 10);
    await recordOperatorRejection(ctx, a.id, "Sin personal para recibir esta semana (demo).");
  }

  // 8. Cancelled by the generator before evaluation.
  {
    step(3, 12);
    const lot = await register({
      type: "food_surplus",
      category: "bakery",
      quantity: 30,
      condition: "near_expiry",
      separation: "separated",
      expiryDate: isoDate(daysAgo(now, 3), 1),
      expiryDateType: "best_before",
      reportedContamination: false,
      description: "Tortas del día anterior.",
      location: { zone: "oeste", address: "Pastelería (demo)" },
    });
    step(3, 18);
    await cancelLot(ctx, lot.id, "El generador las vendió con descuento.");
  }

  // 9. Proposal waiting for inspection and confirmation.
  {
    step(1, 12);
    const lot = await register({
      type: "food_surplus",
      category: "fruits",
      quantity: 70,
      condition: "near_expiry",
      separation: "separated",
      expiryDate: isoDate(daysAgo(now, 1), 3),
      expiryDateType: "best_before",
      reportedContamination: false,
      description: "Plátanos maduros, aptos para consumo inmediato.",
      location: { zone: "centro", address: "Mercado Los Pozos, puesto 8 (demo)" },
    });
    step(1, 13);
    await evaluateAndPropose(ctx, lot.id);
  }

  // 10. Evaluated without any eligible destination.
  {
    step(1, 15);
    const lot = await register({
      type: "food_surplus",
      category: "packaged_goods",
      quantity: 25,
      condition: "spoiled",
      separation: "separated",
      expiryDate: isoDate(daysAgo(now, 1), 10),
      expiryDateType: "use_by",
      reportedContamination: false,
      description: "Embutidos envasados con la cadena de frío interrumpida.",
      location: { zone: "este", address: "Minimarket (demo)" },
    });
    step(1, 16);
    await evaluateAndPropose(ctx, lot.id);
  }

  // 11. Mixed material that still has an eligible destination: needs review before confirming.
  {
    step(0, 9);
    const lot = await register({
      type: "organic_waste",
      category: "bakery",
      quantity: 40,
      condition: "damaged",
      separation: "mixed",
      expiryDate: null,
      expiryDateType: "none",
      reportedContamination: false,
      description: "Pan duro mezclado con servilletas de papel.",
      location: { zone: "norte", address: "Panadería zona Norte (demo)" },
    });
    step(0, 10);
    await evaluateAndPropose(ctx, lot.id);
  }

  return repository.dump();
}
