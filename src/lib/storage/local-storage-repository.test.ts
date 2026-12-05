import { beforeEach, describe, expect, it, vi } from "vitest";
import { demoOperators } from "@/data/demo-operators";
import type { Assignment, LotEvent } from "@/types";
import { createLocalStorageRepository, createMemoryStorage, type KeyValueStorage } from "./local-storage-repository";

const now = () => new Date("2026-12-05T12:00:00.000Z");

describe("localStorage repository", () => {
  let storage: KeyValueStorage;

  beforeEach(() => {
    storage = createMemoryStorage();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("seeds the demo dataset on first read", async () => {
    const repo = createLocalStorageRepository(storage, { now });
    const lots = await repo.getLots();
    expect(lots.length).toBeGreaterThan(4);
    expect(lots.every((lot) => lot.source === "demo")).toBe(true);
    expect(await repo.getOperators()).toEqual(demoOperators);
    expect((await repo.getAssignments()).length).toBeGreaterThan(0);
    expect((await repo.getEvents()).length).toBeGreaterThanOrEqual(lots.length);
  });

  it("does not reseed once the user has emptied data", async () => {
    const repo = createLocalStorageRepository(storage, { now });
    await repo.getLots();
    storage.setItem("wasteflow:v2:simulated:lots", "[]");
    expect(await createLocalStorageRepository(storage, { now }).getLots()).toEqual([]);
  });

  it("upserts lots by id and persists across instances", async () => {
    const repo = createLocalStorageRepository(storage, { now });
    const [first, ...rest] = await repo.getLots();
    const seededLots = rest.length + 1;

    await repo.saveLot({ ...first, quantity: 999 });
    await repo.saveLot({ ...first, id: "lot-new" });

    const reloaded = await createLocalStorageRepository(storage, { now }).getLots();
    expect(reloaded).toHaveLength(seededLots + 1);
    expect(reloaded.find((lot) => lot.id === first.id)?.quantity).toBe(999);
  });

  it("refuses to save invalid data", async () => {
    const repo = createLocalStorageRepository(storage, { now });
    const [first] = await repo.getLots();
    await expect(repo.saveLot({ ...first, quantity: -1 })).rejects.toThrow();
    expect((await repo.getLots()).find((lot) => lot.id === first.id)?.quantity).toBe(first.quantity);
  });

  it("updates operator capacity", async () => {
    const repo = createLocalStorageRepository(storage, { now });
    const [op] = await repo.getOperators();
    await repo.saveOperator({ ...op, committedKg: 0, maxCapacityKg: 800 });
    expect((await repo.getOperators())[0]).toMatchObject({ committedKg: 0, maxCapacityKg: 800 });
  });

  it("stores assignments and events", async () => {
    const repo = createLocalStorageRepository(storage, { now });
    const assignment: Assignment = {
      id: "as-1",
      lotId: "demo-lot-frutas",
      operatorId: "demo-op-centro-solidario",
      recommendedQuantityKg: 120,
      assignedQuantityKg: null,
      receivedQuantityKg: null,
      processedQuantityKg: null,
      score: 82.5,
      reasons: ["category_accepted"],
      status: "proposed",
      rejectionReason: null,
      rulesVersion: "test",
      createdAt: now().toISOString(),
      confirmedAt: null,
    };
    const event: LotEvent = {
      id: "ev-1",
      lotId: "demo-lot-frutas",
      previousStatus: "draft",
      newStatus: "evaluated",
      action: "evaluated",
      note: "",
      createdAt: now().toISOString(),
    };
    await repo.saveAssignment(assignment);
    await repo.saveEvent(event);
    expect((await repo.getAssignments()).at(-1)).toEqual(assignment);
    expect((await repo.getEvents()).at(-1)).toEqual(event);
  });

  it("skips corrupted records and survives invalid JSON", async () => {
    const repo = createLocalStorageRepository(storage, { now });
    const lots = await repo.getLots();
    storage.setItem("wasteflow:v2:simulated:lots", JSON.stringify([...lots, { id: "broken" }]));
    expect(await repo.getLots()).toHaveLength(lots.length);

    storage.setItem("wasteflow:v2:simulated:operators", "{not json");
    expect(await repo.getOperators()).toEqual([]);
  });

  it("resets to the demo dataset", async () => {
    const repo = createLocalStorageRepository(storage, { now });
    const seeded = await repo.getLots();
    await repo.saveLot({ ...seeded[0], id: "extra" });
    await repo.resetDemoData();
    expect(await repo.getLots()).toEqual(seeded);
  });
});
