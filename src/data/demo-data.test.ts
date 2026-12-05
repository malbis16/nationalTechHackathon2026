import { describe, expect, it } from "vitest";
import { isHazardous, WASTE_CATALOG } from "@/features/waste/catalog";
import { COLLECTION_NAMES, COLLECTIONS } from "@/lib/storage/collections";
import { buildDemoDataset } from "./demo-dataset";
import { demoOperators } from "./demo-operators";
import { buildOwnWorkspace } from "./workspaces";

const now = new Date("2026-12-05T12:00:00.000Z");

describe("demo operators", () => {
  it("are valid, flagged as demo, named as such and never claim a verification", () => {
    for (const op of demoOperators) {
      expect(COLLECTIONS.operators.parse(op)).toEqual(op);
      expect(op.isDemo).toBe(true);
      expect(op.name).toMatch(/Demo$/);
      expect(op.authorizationStatus).not.toBe("verified");
      expect(op.lastVerifiedAt).toBeUndefined();
      expect(op.website).toBeUndefined();
      expect(op.contactPhone).toBeUndefined();
    }
  });

  it("cover the compatibility scenarios of section 4.B", () => {
    const some = (predicate: (op: (typeof demoOperators)[number]) => boolean) => demoOperators.some(predicate);
    expect(some((op) => op.services.dropOff && !op.services.pickup)).toBe(true); // reception point only
    expect(some((op) => op.services.pickup && !op.services.dropOff)).toBe(true); // pickup only
    expect(some((op) => op.availability === "unknown" && op.active)).toBe(true);
    expect(some((op) => op.availability === "unavailable")).toBe(true);
    expect(some((op) => !op.active)).toBe(true);
    expect(some((op) => op.acceptsDamagedBatteries)).toBe(true);
    expect(some((op) => op.receptionConditions === undefined)).toBe(true);
  });
});

describe("simulated dataset", () => {
  it("validates every record against its collection schema", async () => {
    const data = await buildDemoDataset(now);
    for (const name of COLLECTION_NAMES) {
      for (const record of data[name]) expect(COLLECTIONS[name].parse(record), name).toEqual(record);
    }
  });

  it("is deterministic for a given date", async () => {
    expect(await buildDemoDataset(now)).toEqual(await buildDemoDataset(now));
  });

  it("gives every item a demo household of the same neighborhood", async () => {
    const data = await buildDemoDataset(now);
    for (const item of data.wasteItems) {
      const owner = data.users.find((user) => user.id === item.userId);
      expect(owner?.isDemo, item.id).toBe(true);
      expect(item.neighborhood).toBe(owner?.neighborhood);
      expect(item.createdAt <= now.toISOString()).toBe(true);
    }
  });

  it("includes the cases the demo must show", async () => {
    const { users, wasteItems } = await buildDemoDataset(now);
    // Neighborhood grouping needs several distinct households in one zone.
    const urbari = users.filter((user) => user.neighborhood === "urbari");
    expect(urbari.length).toBeGreaterThanOrEqual(5);
    // A swollen battery, an item without a management route, and mixed units.
    expect(wasteItems.some(isHazardous)).toBe(true);
    expect(wasteItems.some((item) => WASTE_CATALOG[item.subtype].needsGuidance)).toBe(true);
    expect(new Set(wasteItems.map((item) => item.unit)).size).toBeGreaterThan(1);
  });
});

describe("own workspace", () => {
  it("starts with one household and no waste", async () => {
    const data = await buildOwnWorkspace(now);
    expect(data.users).toHaveLength(1);
    expect(data.users[0].isDemo).toBe(false);
    expect(data.wasteItems).toEqual([]);
    expect(data.operators).toEqual(demoOperators);
  });
});

describe("simulated requests", () => {
  it("show every stage of a request, each with its history, all in the past", async () => {
    const { requests, events, wasteItems } = await buildDemoDataset(now);
    expect(new Set(requests.map((r) => r.status))).toEqual(
      new Set(["pending", "completed", "scheduled", "under_review", "rejected", "cancelled"]),
    );
    for (const request of requests) {
      const history = events.filter((e) => e.subjectId === request.id);
      expect(history.at(-1)?.newStatus, request.id).toBe(request.status);
      expect(request.createdAt <= now.toISOString()).toBe(true);
    }
    // Items follow their request: delivered, reserved, or free again.
    const status = (id: string) => wasteItems.find((i) => i.id === id)?.status;
    expect(status("demo-item-09")).toBe("delivered");
    expect(status("demo-item-01")).toBe("reserved");
    expect(status("demo-item-13")).toBe("available");
    expect(status("demo-item-08")).toBe("available");
    // Scenario 3 stays out of any request: the swollen battery needs specialized guidance.
    expect(status("demo-item-11")).toBe("available");
  });
});
