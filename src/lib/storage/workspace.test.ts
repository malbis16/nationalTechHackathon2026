import { beforeEach, describe, expect, it, vi } from "vitest";
import { demoOperators } from "@/data/demo-operators";
import { WORKSPACE_SEEDS } from "@/data/workspaces";
import { createLocalStorageRepository, createMemoryStorage, type KeyValueStorage } from "./local-storage-repository";
import { MODE_KEY, prefixFor, readCurrentUser, readMode, writeCurrentUser, writeMode } from "./workspace";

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

  it("own workspace has one household, no waste and the demo destinations", async () => {
    const own = repoFor(storage, "own");
    expect((await own.list("users")).map((user) => user.id)).toEqual(["me"]);
    expect(await own.list("wasteItems")).toEqual([]);
    expect(await own.list("requests")).toEqual([]);
    const operators = await own.list("operators");
    expect(operators.map((op) => op.id)).toEqual(demoOperators.map((op) => op.id));
    expect(operators.every((op) => op.isDemo)).toBe(true);
  });

  it("simulated workspace holds several demo households and their waste", async () => {
    const simulated = repoFor(storage, "simulated");
    expect((await simulated.list("users")).length).toBeGreaterThan(1);
    expect((await simulated.list("wasteItems")).length).toBeGreaterThan(5);
  });

  it("keeps the two workspaces isolated", async () => {
    const own = repoFor(storage, "own");
    const simulated = repoFor(storage, "simulated");
    const [demoItem] = await simulated.list("wasteItems");

    await own.save("wasteItems", { ...demoItem, id: "mine", userId: "me", source: "manual" });
    await simulated.resetDemoData();

    expect((await own.list("wasteItems")).map((item) => item.id)).toEqual(["mine"]);
    expect((await simulated.list("wasteItems")).some((item) => item.id === "mine")).toBe(false);
  });
});

describe("active household", () => {
  it("is always the own household in the own workspace", () => {
    const storage = createMemoryStorage();
    writeCurrentUser(storage, "own", "demo-user-luis");
    expect(readCurrentUser(storage, "own")).toBe("me");
  });

  it("defaults to the first demo household and remembers the choice per workspace", () => {
    const storage = createMemoryStorage();
    expect(readCurrentUser(storage, "simulated")).toBe("demo-user-ana");
    writeCurrentUser(storage, "simulated", "demo-user-carla");
    expect(readCurrentUser(storage, "simulated")).toBe("demo-user-carla");
  });
});
