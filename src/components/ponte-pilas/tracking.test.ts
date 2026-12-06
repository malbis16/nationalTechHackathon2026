import { describe, expect, it } from "vitest";
import {
  DELIVERIES_KEY,
  DEMO_CITIZEN,
  STATUS_FLOW,
  cancelDelivery,
  canCancel,
  createDelivery,
  demoDeliveries,
  generateCode,
  isValidCode,
  loadDeliveries,
  nextStatus,
  normalizeCode,
  progressOf,
  restoreDemoDeliveries,
  saveDeliveries,
  simulateNextStep,
  type NewDelivery,
} from "./tracking";

const now = new Date("2026-12-05T12:00:00.000Z");
const later = new Date("2026-12-05T15:00:00.000Z");

const dropoff: NewDelivery = {
  mode: "dropoff",
  wasteType: "Pilas y baterías",
  quantity: "12 pilas",
  hazardous: false,
  citizenName: "Ana",
  citizenCI: "123 SC",
  pointId: "pt-centro",
  pointName: "Punto Verde",
  barrio: "Centro",
};
const pickup: NewDelivery = { ...dropoff, mode: "pickup", address: "Calle 1", date: "2026-12-06", slot: "Mañana" };

function memoryStorage() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

describe("tracking codes", () => {
  it("generates readable codes without ambiguous characters", () => {
    const code = generateCode(new Set());
    expect(isValidCode(code)).toBe(true);
    expect(code).not.toMatch(/[01OIL]/);
  });

  it("never repeats a taken code", () => {
    let calls = 0;
    // The first six draws spell a taken code, the next ones a free one.
    const random = () => (calls++ < 6 ? 0 : 0.5);
    const taken = generateCode(new Set(), () => 0);
    expect(generateCode(new Set([taken]), random)).not.toBe(taken);
  });

  it("normalizes what people type", () => {
    expect(normalizeCode(" pp-dem a23 ")).toBe("PP-DEMA23");
    expect(normalizeCode("dema23")).toBe("PP-DEMA23");
    expect(isValidCode("PP-123")).toBe(false);
  });
});

describe("status flow", () => {
  it("starts at the first step of its mode", () => {
    expect(createDelivery(dropoff, now, new Set()).status).toBe("registered");
    const created = createDelivery(pickup, now, new Set());
    expect(created.status).toBe("requested");
    expect(created.history).toEqual([{ status: "requested", at: now.toISOString(), simulated: false }]);
  });

  it("walks every step and stops at the authorized manager, never 'recycled'", () => {
    let delivery = createDelivery(pickup, now, new Set());
    const seen = [delivery.status];
    while (nextStatus(delivery)) {
      delivery = simulateNextStep(delivery, later);
      seen.push(delivery.status);
    }
    expect(seen).toEqual(STATUS_FLOW.pickup);
    expect(delivery.status).toBe("handed_to_manager");
    expect(progressOf(delivery)).toBe(1);
    expect(delivery.history.slice(1).every((event) => event.simulated)).toBe(true);
    expect(() => simulateNextStep(delivery, later)).toThrow();
  });

  it("lets the citizen cancel only before handing the waste over", () => {
    const registered = createDelivery(dropoff, now, new Set());
    expect(canCancel(registered)).toBe(true);
    const cancelled = cancelDelivery(registered, later);
    expect(cancelled.status).toBe("cancelled");
    expect(nextStatus(cancelled)).toBeNull();
    expect(progressOf(cancelled)).toBeCloseTo(1 / 3);

    const received = simulateNextStep(registered, later);
    expect(canCancel(received)).toBe(false);
    expect(() => cancelDelivery(received, later)).toThrow();
  });
});

describe("storage", () => {
  it("seeds the examples once and keeps the user's records", () => {
    const storage = memoryStorage();
    const seeded = loadDeliveries(storage, now);
    expect(seeded.map((d) => d.code).sort()).toEqual(demoDeliveries(now).map((d) => d.code).sort());
    expect(seeded.every((d) => d.demo && isValidCode(d.code))).toBe(true);

    saveDeliveries(storage, []);
    expect(loadDeliveries(storage, now)).toEqual([]);
  });

  it("returns newest first and skips broken records", () => {
    const storage = memoryStorage();
    const older = createDelivery(dropoff, now, new Set());
    const newer = createDelivery(pickup, later, new Set([older.code]));
    storage.setItem(DELIVERIES_KEY, JSON.stringify([older, { code: 42 }, newer]));
    expect(loadDeliveries(storage, now).map((d) => d.code)).toEqual([newer.code, older.code]);

    storage.setItem(DELIVERIES_KEY, "{not json");
    expect(loadDeliveries(storage, now)).toEqual([]);
  });
});

describe("demo data", () => {
  const now = new Date("2026-12-05T15:00:00Z");

  it("covers every stage of both modes, with fictitious citizens", () => {
    const examples = demoDeliveries(now);
    expect(new Set(examples.map((d) => d.status))).toEqual(
      new Set(["registered", "requested", "scheduled", "received", "handed_to_manager"]),
    );
    expect(new Set(examples.map((d) => d.code)).size).toBe(examples.length);
    expect(examples.every((d) => d.demo && d.citizenName === DEMO_CITIZEN.name)).toBe(true);
    expect(examples.filter((d) => d.mode === "pickup").every((d) => d.location)).toBe(true);
  });

  it("restores the examples without touching the citizen's own deliveries", () => {
    const own = createDelivery(
      {
        mode: "dropoff",
        wasteType: "Pilas y baterías",
        quantity: "4 pilas",
        hazardous: false,
        citizenName: "Ana",
        citizenCI: "123 SC",
        barrio: "Centro",
        pointId: "pt-centro",
        pointName: "Punto Verde",
      },
      now,
      new Set(),
    );
    const restored = restoreDemoDeliveries([own], now);
    expect(restored).toContainEqual(own);
    expect(restored.filter((d) => d.demo)).toHaveLength(demoDeliveries(now).length);
    // Running it twice does not duplicate the examples.
    expect(restoreDemoDeliveries(restored, now)).toHaveLength(restored.length);
  });
});
