import { describe, expect, it } from "vitest";
import { demoOperators } from "@/data/demo-operators";
import type { Operator } from "@/types";
import { outcomeOf } from "./checks";
import { COMPATIBILITY_LEVELS, evaluateOperator, rankDestinations, type MatchItem } from "./evaluate";

const phone: MatchItem = { id: "phone", category: "raee", subtype: "mobile_phone", condition: "damaged" };
const laptop: MatchItem = { id: "laptop", category: "raee", subtype: "laptop", condition: "working" };
const aa: MatchItem = { id: "aa", category: "batteries", subtype: "household_battery", condition: "unknown" };
const swollen: MatchItem = {
  id: "swollen",
  category: "batteries",
  subtype: "device_battery",
  condition: "swollen_or_leaking",
};
const thermometer: MatchItem = { id: "thermo", category: "special", subtype: "other_special", condition: "damaged" };

/** A fully known, favorable destination; each test changes one thing. */
const base: Operator = {
  id: "op",
  name: "Operador de prueba",
  type: "reception_point",
  acceptedCategories: ["raee", "batteries"],
  acceptedSubtypes: ["mobile_phone", "household_battery"],
  acceptsDamagedBatteries: false,
  services: { dropOff: true, pickup: true },
  coverageNeighborhoods: ["centro"],
  receptionConditions: "Equipos completos.",
  authorizationStatus: "unverified",
  availability: "available",
  isDemo: true,
  active: true,
};
const dropoff = { mode: "dropoff", neighborhood: "centro" } as const;
const pickup = { mode: "pickup", neighborhood: "centro" } as const;
const codes = (op: Operator, items: MatchItem[], ctx: typeof dropoff | typeof pickup) =>
  evaluateOperator(op, items, ctx).checks.map((c) => c.code);

describe("compatibility rules (4.B)", () => {
  it("accepts the phone and receives drop-offs: compatible for drop-off", () => {
    const result = evaluateOperator(base, [phone], dropoff);
    expect(result.level).toBe("compatible");
    expect(result.checks.every((c) => outcomeOf(c) === "pass")).toBe(true);
  });

  it("accepts RAEE without saying which subtypes: requires confirmation", () => {
    const op = { ...base, acceptedSubtypes: ["household_battery" as const] };
    expect(evaluateOperator(op, [phone], dropoff).level).toBe("needs_confirmation");
    expect(codes(op, [phone], dropoff)).toContain("subtype_unconfirmed");
  });

  it("does not accept the subtype: not recommended (section 9)", () => {
    expect(evaluateOperator(base, [laptop], dropoff).level).toBe("not_compatible");
    expect(codes(base, [laptop], dropoff)).toContain("subtype_not_accepted");
  });

  it("receives batteries but does not pick up: not compatible with pickup", () => {
    const op = { ...base, services: { dropOff: true, pickup: false } };
    expect(evaluateOperator(op, [aa], pickup).level).toBe("not_compatible");
    expect(codes(op, [aa], pickup)).toContain("no_pickup");
    expect(evaluateOperator(op, [aa], dropoff).level).toBe("compatible");
  });

  it("unknown availability: subject to confirmation (section 9)", () => {
    const op = { ...base, availability: "unknown" as const };
    expect(evaluateOperator(op, [phone], dropoff).level).toBe("needs_confirmation");
  });

  it("inactive or unavailable operator: never recommended", () => {
    expect(evaluateOperator({ ...base, active: false }, [phone], dropoff).level).toBe("not_compatible");
    expect(evaluateOperator({ ...base, availability: "unavailable" }, [phone], dropoff).level).toBe("not_compatible");
  });

  it("checks pickup coverage; unknown coverage is not favorable", () => {
    expect(evaluateOperator(base, [phone], { mode: "pickup", neighborhood: "urbari" }).level).toBe("not_compatible");
    const unknown = { ...base, coverageNeighborhoods: undefined };
    expect(codes(unknown, [phone], pickup)).toContain("coverage_unknown");
    expect(evaluateOperator(unknown, [phone], pickup).level).toBe("needs_confirmation");
    // Coverage is about pickups only.
    expect(evaluateOperator(base, [phone], { mode: "dropoff", neighborhood: "urbari" }).level).toBe("compatible");
  });

  it("undocumented reception conditions require confirmation", () => {
    const op = { ...base, receptionConditions: undefined };
    expect(evaluateOperator(op, [phone], dropoff).level).toBe("needs_confirmation");
  });

  it("every item must be accepted", () => {
    expect(evaluateOperator(base, [phone, aa], dropoff).level).toBe("compatible");
    expect(evaluateOperator(base, [phone, laptop], dropoff).level).toBe("not_compatible");
  });
});

describe("safety rules (4.E)", () => {
  it("a swollen battery only goes where damaged batteries are explicitly accepted", () => {
    const op = { ...base, acceptedSubtypes: [...base.acceptedSubtypes, "device_battery" as const] };
    expect(codes(op, [swollen], dropoff)).toContain("hazardous_not_accepted");
    expect(evaluateOperator(op, [swollen], dropoff).level).toBe("not_compatible");
    expect(evaluateOperator({ ...op, acceptsDamagedBatteries: true }, [swollen], dropoff).level).toBe("compatible");
  });

  it("an item without an identified route is never matched", () => {
    const op = { ...base, acceptedCategories: ["special" as const], acceptedSubtypes: [] };
    expect(codes(op, [thermometer], dropoff)).toContain("needs_guidance");
    expect(evaluateOperator(op, [thermometer], dropoff).level).toBe("not_compatible");
  });
});

describe("demo destinations", () => {
  const top = (items: MatchItem[], ctx: Parameters<typeof rankDestinations>[2]) =>
    rankDestinations(demoOperators, items, ctx).filter((e) => e.level !== "not_compatible");

  it("scenario 1: RAEE pickup in Urbarí finds a compatible demo collector", () => {
    const results = top([laptop, phone], { mode: "pickup", neighborhood: "urbari" });
    expect(results[0]).toMatchObject({ level: "compatible", operator: { id: "demo-op-ecorecoleccion" } });
  });

  it("scenario 3: the swollen battery is only offered to the specialized manager, pending confirmation", () => {
    const results = top([swollen], { mode: "dropoff", neighborhood: "urbari" });
    expect(results.map((e) => [e.operator.id, e.level])).toEqual([
      ["demo-op-gestor-especializado", "needs_confirmation"],
    ]);
  });

  it("ranks by level, then fewer pending checks, and never hides incompatible ones", () => {
    const ranked = rankDestinations(demoOperators, [phone], dropoff);
    expect(ranked).toHaveLength(demoOperators.length);
    const order = ranked.map((e) => COMPATIBILITY_LEVELS.indexOf(e.level));
    expect(order).toEqual(order.toSorted((a, b) => a - b));
    expect(ranked.find((e) => e.operator.id === "demo-op-cartuchos")?.level).toBe("not_compatible");
  });
});

describe("matching service", () => {
  it("ranks destinations for stored items and rejects unknown ones", async () => {
    const { createInMemoryRepository } = await import("@/lib/storage/memory-repository");
    const { createServiceContext } = await import("@/features/shared/service");
    const { findDestinations } = await import("./matching.service");
    const { buildDemoDataset } = await import("@/data/demo-dataset");
    const ctx = createServiceContext(createInMemoryRepository(await buildDemoDataset(new Date("2026-12-05T12:00:00Z"))));

    const ranked = await findDestinations(ctx, ["demo-item-11"], { mode: "dropoff", neighborhood: "urbari" });
    expect(ranked[0]).toMatchObject({ level: "needs_confirmation", operator: { id: "demo-op-gestor-especializado" } });
    await expect(findDestinations(ctx, ["nope"], dropoff)).rejects.toMatchObject({ code: "not_found" });
  });
});
