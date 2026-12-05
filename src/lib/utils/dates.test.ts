import { describe, expect, it } from "vitest";
import { daysBetween, toIsoDate } from "./dates";

describe("dates", () => {
  it("uses the Bolivian calendar date, not UTC", () => {
    // 02:00 UTC on Dec 6 is still Dec 5 in Santa Cruz (UTC-4).
    expect(toIsoDate(new Date("2026-12-06T02:00:00Z"))).toBe("2026-12-05");
    expect(toIsoDate(new Date("2026-12-06T02:00:00Z"), "UTC")).toBe("2026-12-06");
  });

  it("counts whole days between dates", () => {
    expect(daysBetween("2026-12-05", "2026-12-08")).toBe(3);
    expect(daysBetween("2026-12-05", "2026-12-03")).toBe(-2);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
  });
});
