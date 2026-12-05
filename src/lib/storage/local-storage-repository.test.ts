import { beforeEach, describe, expect, it, vi } from "vitest";
import { demoOperators } from "@/data/demo-operators";
import type { HistoryEvent } from "@/types";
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
    const items = await repo.list("wasteItems");
    expect(items.length).toBeGreaterThan(5);
    expect(items.every((item) => item.source === "demo")).toBe(true);
    expect(await repo.list("operators")).toEqual(demoOperators);
    expect((await repo.list("users")).length).toBeGreaterThan(1);
  });

  it("does not reseed once the user has emptied data", async () => {
    const repo = createLocalStorageRepository(storage, { now });
    await repo.list("wasteItems");
    storage.setItem("wasteflow:v3:simulated:wasteItems", "[]");
    expect(await createLocalStorageRepository(storage, { now }).list("wasteItems")).toEqual([]);
  });

  it("upserts by id and persists across instances", async () => {
    const repo = createLocalStorageRepository(storage, { now });
    const [first, ...rest] = await repo.list("wasteItems");

    await repo.save("wasteItems", { ...first, quantity: 9 });
    await repo.save("wasteItems", { ...first, id: "item-new" });

    const reloaded = await createLocalStorageRepository(storage, { now }).list("wasteItems");
    expect(reloaded).toHaveLength(rest.length + 2);
    expect(reloaded.find((item) => item.id === first.id)?.quantity).toBe(9);
  });

  it("refuses to save invalid data", async () => {
    const repo = createLocalStorageRepository(storage, { now });
    const [first] = await repo.list("wasteItems");
    await expect(repo.save("wasteItems", { ...first, quantity: -1 })).rejects.toThrow();
    // A subtype from another category is invalid too.
    await expect(repo.save("wasteItems", { ...first, category: "batteries", subtype: "laptop" })).rejects.toThrow();
    expect((await repo.list("wasteItems")).find((item) => item.id === first.id)).toEqual(first);
  });

  it("stores history events", async () => {
    const repo = createLocalStorageRepository(storage, { now });
    const event: HistoryEvent = {
      id: "ev-1",
      subjectType: "request",
      subjectId: "req-1",
      action: "submit",
      previousStatus: "draft",
      newStatus: "pending",
      note: "",
      actorType: "user",
      createdAt: now().toISOString(),
    };
    await repo.save("events", event);
    expect((await repo.list("events")).find((e) => e.id === "ev-1")).toEqual(event);
  });

  it("skips corrupted records and survives invalid JSON", async () => {
    const repo = createLocalStorageRepository(storage, { now });
    const items = await repo.list("wasteItems");
    storage.setItem("wasteflow:v3:simulated:wasteItems", JSON.stringify([...items, { id: "broken" }]));
    expect(await repo.list("wasteItems")).toHaveLength(items.length);

    storage.setItem("wasteflow:v3:simulated:operators", "{not json");
    expect(await repo.list("operators")).toEqual([]);
  });

  it("resets to the demo dataset", async () => {
    const repo = createLocalStorageRepository(storage, { now });
    const seeded = await repo.list("wasteItems");
    await repo.save("wasteItems", { ...seeded[0], id: "extra" });
    await repo.resetDemoData();
    expect(await repo.list("wasteItems")).toEqual(seeded);
  });
});
