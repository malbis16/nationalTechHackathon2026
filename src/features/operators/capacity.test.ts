import { describe, expect, it } from "vitest";
import { demoOperators } from "@/data/demo-operators";
import { CapacityError, releaseCapacity, reserveCapacity } from "./capacity";
import { availableCapacityKg } from "./operator.schema";

const operator = demoOperators.find((op) => op.id === "demo-op-centro-solidario")!; // 500 max, 150 committed

describe("capacity reservation (rule 7.4)", () => {
  it("reserves on confirmation without mutating the original", () => {
    const updated = reserveCapacity(operator, 100);
    expect(updated.committedKg).toBe(250);
    expect(availableCapacityKg(updated)).toBe(250);
    expect(operator.committedKg).toBe(150);
  });

  it("allows reserving exactly the available capacity", () => {
    expect(availableCapacityKg(reserveCapacity(operator, 350))).toBe(0);
  });

  it("never reserves beyond available capacity", () => {
    expect(() => reserveCapacity(operator, 351)).toThrow(CapacityError);
  });

  it("rejects non-positive quantities", () => {
    expect(() => reserveCapacity(operator, 0)).toThrow(RangeError);
    expect(() => releaseCapacity(operator, -1)).toThrow(RangeError);
  });

  it("releases on cancellation or rejection, never below zero", () => {
    expect(releaseCapacity(operator, 50).committedKg).toBe(100);
    expect(releaseCapacity(operator, 999).committedKg).toBe(0);
  });
});
