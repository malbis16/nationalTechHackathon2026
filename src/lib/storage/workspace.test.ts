import { beforeEach, describe, expect, it, vi } from "vitest";
import { demoOperators } from "@/data/demo-operators";
import { WORKSPACE_SEEDS } from "@/data/workspaces";
import { createLocalStorageRepository, createMemoryStorage, type KeyValueStorage } from "./local-storage-repository";
import { MODE_KEY, prefixFor, readMode, writeMode } from "./workspace";

const now = () => new Date("2026-12-05T12:00:00.000Z");
const repoFor = (storage: KeyValueStorage, mode: "own" | "simulated") =>
  createLocalStorageRepository(storage, { now, prefix: prefixFor(mode), seed: WORKSPACE_SEEDS[mode] });

describe("data workspaces", () => {
  let storage: KeyValueStorage;
  beforeEach(() => {
    storage = createMemoryStorage();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("starts in the user's own workspace", () => {
    expect(readMode(storage)).toBe("own");
    storage.setItem(MODE_KEY, "nonsense");
    expect(readMode(storage)).toBe("own");
  });

  it("remembers the selected mode", () => {
    writeMode(storage, "simulated");
    expect(readMode(storage)).toBe("simulated");
  });

  it("own workspace has no lots and demo operators with free capacity", async () => {
    const own = repoFor(storage, "own");
    expect(await own.getLots()).toEqual([]);
    expect(await own.getAssignments()).toEqual([]);
    const operators = await own.getOperators();
    expect(operators.map((op) => op.id)).toEqual(demoOperators.map((op) => op.id));
    expect(operators.every((op) => op.committedKg === 0 && op.isDemo)).toBe(true);
  });

  it("simulated workspace holds the generated history", async () => {
    const simulated = repoFor(storage, "simulated");
    expect((await simulated.getLots()).length).toBeGreaterThan(4);
    expect((await simulated.getAssignments()).length).toBeGreaterThan(0);
  });

  it("keeps the two workspaces isolated", async () => {
    const own = repoFor(storage, "own");
    const simulated = repoFor(storage, "simulated");
    const [demoLot] = await simulated.getLots();

    await own.saveLot({ ...demoLot, id: "mine", source: "manual" });
    await simulated.resetDemoData();

    expect((await own.getLots()).map((lot) => lot.id)).toEqual(["mine"]);
    expect((await simulated.getLots()).some((lot) => lot.id === "mine")).toBe(false);
  });
});
