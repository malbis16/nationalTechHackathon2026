import { beforeAll, describe, expect, it } from "vitest";
import { assignmentSchema } from "@/features/allocation/assignment.schema";
import { evaluateLot } from "@/features/allocation/evaluate";
import { lotSchema } from "@/features/lots/lot.schema";
import { operatorSchema } from "@/features/operators/operator.schema";
import { lotEventSchema } from "@/features/tracking/lot-event.schema";
import type { RepositoryData } from "@/lib/storage/memory-repository";
import { LOT_STATUSES } from "@/types/domain";
import { buildDemoDataset } from "./demo-dataset";
import { createDemoLots } from "./demo-lots";
import { demoOperators } from "./demo-operators";

const now = new Date("2026-12-05T12:00:00.000Z");

describe("demo operators", () => {
  it("are valid, flagged as demo and named as such", () => {
    expect(demoOperators.length).toBeGreaterThanOrEqual(3);
    for (const op of demoOperators) {
      expect(operatorSchema.parse(op)).toEqual(op);
      expect(op.isDemo).toBe(true);
      expect(op.name).toMatch(/Demo$/);
    }
  });

  it("include the three operators required by section 14", () => {
    const names = demoOperators.map((op) => op.name);
    expect(names).toEqual(
      expect.arrayContaining(["Centro Solidario Demo", "Compostera Verde Demo", "BioTransformación Demo"]),
    );
  });

  it("cover inactive and unconfirmed operators", () => {
    expect(demoOperators.some((op) => !op.active)).toBe(true);
    expect(demoOperators.some((op) => op.availability !== "confirmed")).toBe(true);
  });
});

describe("base demo lots (section 14)", () => {
  const byId = Object.fromEntries(createDemoLots(now).map((lot) => [lot.id, lot]));
  const today = now.toISOString().slice(0, 10);

  it("covers the four required scenarios", () => {
    expect(byId["demo-lot-frutas"].type).toBe("food_surplus");
    expect(byId["demo-lot-frutas"].expiryDate! > today).toBe(true);
    expect(byId["demo-lot-restos-vegetales"]).toMatchObject({ type: "organic_waste", separation: "separated" });
    expect(byId["demo-lot-vencido"].expiryDateType).toBe("use_by");
    expect(byId["demo-lot-vencido"].expiryDate! < today).toBe(true);
    expect(byId["demo-lot-mezclado"]).toMatchObject({ separation: "mixed", status: "pending_review" });
  });

  it("includes an operator with too little capacity for the vegetable scraps lot", () => {
    const bio = demoOperators.find((op) => op.id === "demo-op-biotransformacion")!;
    expect(bio.maxCapacityKg - bio.committedKg).toBeLessThan(byId["demo-lot-restos-vegetales"].quantity);
  });
});

describe("generated demo history", () => {
  let data: RepositoryData;
  beforeAll(async () => {
    data = await buildDemoDataset(now);
  });

  it("produces only valid records, all lots flagged as demo", () => {
    for (const lot of data.lots) {
      expect(lotSchema.parse(lot)).toEqual(lot);
      expect(lot.source).toBe("demo");
    }
    for (const a of data.assignments) expect(assignmentSchema.parse(a)).toEqual(a);
    for (const e of data.events) expect(lotEventSchema.parse(e)).toEqual(e);
  });

  it("covers every lot status", () => {
    const statuses = new Set(data.lots.map((lot) => lot.status));
    expect([...statuses].sort()).toEqual([...LOT_STATUSES].sort());
  });

  it("lets the defense show both an assignable proposal and an assignable review", () => {
    // Allocation screens need open lots that can actually be confirmed in each case.
    for (const status of ["proposed", "pending_review"] as const) {
      const assignable = data.lots.some(
        (lot) => lot.status === status && evaluateLot(lot, data.operators, "2026-12-05").eligible.length > 0,
      );
      expect(assignable, status).toBe(true);
    }
  });

  it("is deterministic for a given date", async () => {
    expect(await buildDemoDataset(now)).toEqual(data);
  });

  it("ends with the committed capacity declared in demo-operators.ts", () => {
    // Committed = confirmed assignments + what was received (and is still held).
    for (const op of data.operators) {
      const held = data.assignments
        .filter((a) => a.operatorId === op.id)
        .reduce((sum, a) => {
          if (a.status === "confirmed") return sum + (a.assignedQuantityKg ?? 0);
          if (a.status === "received" || a.status === "processed") return sum + (a.receivedQuantityKg ?? 0);
          return sum;
        }, 0);
      expect(op.committedKg, op.id).toBe(held);
    }
    expect(data.operators).toEqual(demoOperators);
  });

  it("keeps quantities consistent: processed <= received <= assigned", () => {
    for (const a of data.assignments) {
      if (a.receivedQuantityKg !== null) expect(a.receivedQuantityKg).toBeLessThanOrEqual(a.assignedQuantityKg!);
      if (a.processedQuantityKg !== null) expect(a.processedQuantityKg).toBeLessThanOrEqual(a.receivedQuantityKg!);
    }
  });

  it("records a history entry for every lot, never in the future", () => {
    for (const lot of data.lots) {
      const events = data.events.filter((e) => e.lotId === lot.id);
      expect(events.length, lot.id).toBeGreaterThan(0);
      expect(events.at(-1)!.newStatus).toBe(lot.status);
    }
    expect(data.events.every((e) => e.createdAt <= now.toISOString())).toBe(true);
  });
});
