import { describe, expect, it } from "vitest";
import {
  allowedNumbers,
  badgesOf,
  challengesFor,
  confirmedAt,
  deliveryMessage,
  formatNumber,
  guessZone,
  impactOf,
  levelOf,
  parseAmount,
  summarize,
  summaryMessage,
  usesOnlyFacts,
} from "./impact";
import { checkNarrative, templateNarrative } from "./impact-narrative";
import { createDelivery, demoDeliveries, simulateNextStep, type Delivery, type NewDelivery } from "./tracking";

const NOW = new Date("2026-12-05T15:00:00Z");

function delivery(overrides: Partial<NewDelivery>, steps: number, at = NOW): Delivery {
  let d = createDelivery(
    {
      mode: "dropoff",
      wasteType: "Pilas y baterías",
      quantity: "10 pilas",
      hazardous: false,
      citizenName: "Ana",
      citizenCI: "123 SC",
      barrio: "Equipetrol",
      pointId: "pt-equipetrol",
      pointName: "EcoPunto",
      ...overrides,
    },
    at,
    new Set(),
  );
  for (let i = 0; i < steps; i++) d = simulateNextStep(d, at);
  return d;
}

describe("parseAmount", () => {
  it.each([
    ["aceite", "1,5 L", 1.5],
    ["aceite", "500 ml", 0.5],
    ["aceite", "3 litros", 3],
    ["aceite", "una botella", 1],
    ["pilas", "12 pilas", 12],
    ["pilas", "12pilas", 12],
    ["electronicos", "2 celulares y 1 cargador", 3],
    ["focos", "focos varios", 1],
  ] as const)("%s %s → %s", (waste, text, value) => {
    expect(parseAmount(waste, text).value).toBe(value);
  });

  it("caps absurd amounts", () => {
    expect(parseAmount("pilas", "99999 pilas").value).toBe(200);
    expect(parseAmount("aceite", "5000 litros").value).toBe(100);
  });
});

describe("impact of a delivery", () => {
  it("only counts once the waste left the citizen's hands", () => {
    expect(impactOf(delivery({}, 0))).toBeNull();
    const received = delivery({}, 1);
    expect(confirmedAt(received)).not.toBeNull();
    expect(impactOf(received)?.amount.value).toBe(10);
  });

  it("counts a pickup when it was collected", () => {
    const pickup = { mode: "pickup" as const, address: "Calle 1", pointId: undefined, pointName: undefined };
    expect(impactOf(delivery(pickup, 2))).toBeNull(); // on the way
    expect(impactOf(delivery(pickup, 3))).not.toBeNull(); // collected
  });

  it("turns oil into protected water and rewards reporting damage", () => {
    const oil = impactOf(delivery({ wasteType: "Aceite usado de cocina", quantity: "1,5 litros" }, 1))!;
    expect(oil.waterLiters).toBe(1500);
    const safe = impactOf(delivery({ quantity: "1 batería" }, 1))!;
    const damaged = impactOf(delivery({ quantity: "1 batería", hazardous: true }, 1))!;
    expect(damaged.points - safe.points).toBe(10);
  });
});

describe("summary, levels and badges", () => {
  it("adds up the demo deliveries and flags them as examples", () => {
    const summary = summarize(demoDeliveries(NOW));
    // PP-DEMA23 is only scheduled: it does not count yet.
    expect(summary.deliveries).toBe(2);
    expect(summary.demoDeliveries).toBe(2);
    expect(summary.oilLiters).toBe(3);
    expect(summary.waterLiters).toBe(3000);
    expect(summary.electronicos).toBe(3);
  });

  it("levels up with points", () => {
    expect(levelOf(0).name).toBe("Semilla");
    expect(levelOf(60)).toMatchObject({ name: "Brote", next: { name: "Árbol del barrio", missing: 90 } });
    expect(levelOf(999).next).toBeNull();
  });

  it("earns badges from what was delivered", () => {
    const summary = summarize([delivery({}, 1), delivery({ hazardous: true, quantity: "1 batería" }, 1)]);
    const earned = badgesOf(summary, []).filter((b) => b.earned).map((b) => b.id);
    expect(earned).toEqual(expect.arrayContaining(["first", "pilas", "hazard"]));
    expect(earned).not.toContain("aceite");
  });
});

describe("neighborhood challenges", () => {
  it("tracks this month's progress for the zone", () => {
    const items = summarize([
      delivery({ wasteType: "Aparatos electrónicos", quantity: "3 cargadores" }, 1),
      delivery({ wasteType: "Aparatos electrónicos", quantity: "2 cargadores" }, 1),
    ]).items;
    const [electronics] = challengesFor("Equipetrol", items, NOW);
    expect(electronics).toMatchObject({ badge: "Guardián del Piraí", target: 5, progress: 5, done: true });
  });

  it("raises the goal for whoever beat it last month", () => {
    const lastMonth = new Date("2026-11-10T12:00:00Z");
    const items = summarize([delivery({ wasteType: "Aparatos electrónicos", quantity: "10 aparatos" }, 1, lastMonth)]).items;
    const [electronics] = challengesFor("Equipetrol", items, NOW);
    expect(electronics.target).toBe(12);
    expect(electronics.progress).toBe(0);
  });

  it("guesses the zone from where the citizen delivers", () => {
    expect(guessZone([delivery({ barrio: "Plan 3000" }, 0), delivery({ barrio: "Plan 3000" }, 0), delivery({}, 0)])).toBe("Plan 3000");
    expect(guessZone([])).toBe("Equipetrol");
  });
});

describe("messages", () => {
  it("formats numbers the Bolivian way", () => {
    expect(formatNumber(1500)).toBe("1.500");
    expect(formatNumber(1.5)).toBe("1,5");
  });

  it("writes the local impact of a delivery", () => {
    const text = deliveryMessage({ waste: "aceite", amount: { value: 1.5, unit: "litros" }, hazardous: false, barrio: "Plan 3000", waterLiters: 1500 });
    expect(text).toContain("1,5 L");
    expect(text).toContain("1.500 litros de agua");
    const battery = deliveryMessage({ waste: "pilas", amount: { value: 1, unit: "unidades" }, hazardous: true, barrio: "Centro", waterLiters: 0 });
    expect(battery).toContain("dañada");
  });

  it("summarizes, or invites to start", () => {
    const base = { deliveries: 0, oilLiters: 0, waterLiters: 0, pilas: 0, electronicos: 0, focos: 0, hazardousReported: 0, zone: "Centro" as const };
    expect(summaryMessage(base)).toContain("Todavía");
    expect(summaryMessage({ ...base, deliveries: 2, oilLiters: 2, waterLiters: 2000, pilas: 5 })).toContain("2.000 litros");
  });

  it("rejects AI text with numbers that are not in the facts", () => {
    const allowed = allowedNumbers({ liters: 1.5, water: 1500 });
    expect(usesOnlyFacts("Con 1,5 L protegiste hasta 1.500 litros.", allowed)).toBe(true);
    expect(usesOnlyFacts("Con 1,5 L protegiste hasta 1,500 litros.", allowed)).toBe(true);
    expect(usesOnlyFacts("Salvaste 20.000 litros.", allowed)).toBe(false);
  });
});

describe("AI narrative checks", () => {
  const request = {
    kind: "delivery" as const,
    waste: "aceite" as const,
    amount: { value: 2, unit: "litros" as const },
    hazardous: false,
    barrio: "Plan 3000",
  };

  it("recomputes the water on the server", () => {
    expect(templateNarrative(request).message).toContain("2.000 litros");
  });

  it("accepts a rewording with the same figures", () => {
    expect(checkNarrative({ message: "Tus 2 L de aceite pueden proteger hasta 2.000 litros de agua del Piraí." }, request)).not.toBeNull();
  });

  it("drops invented figures and recycling promises", () => {
    expect(checkNarrative({ message: "Tus 2 L salvaron 50.000 litros de agua del Piraí." }, request)).toBeNull();
    expect(checkNarrative({ message: "Tu aceite será reciclado en biodiésel, gracias vecino." }, request)).toBeNull();
    expect(checkNarrative({ text: "otro formato" }, request)).toBeNull();
  });
});
