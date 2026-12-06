import { describe, expect, it } from "vitest";
import { APP_DATA } from "./data";
import { SANTA_CRUZ_CENTER, directionsUrl, distanceKm, formatDistance, isNearSantaCruz, sortByDistance } from "./geo";

describe("geo helpers", () => {
  it("measures straight-line distances", () => {
    expect(distanceKm(SANTA_CRUZ_CENTER, SANTA_CRUZ_CENTER)).toBe(0);
    // One degree of latitude is about 111 km.
    expect(distanceKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(111.2, 0);
  });

  it("formats distances for people", () => {
    expect(formatDistance(0.004)).toBe("10 m");
    expect(formatDistance(0.347)).toBe("350 m");
    expect(formatDistance(1.24)).toBe("1,2 km");
    expect(formatDistance(12.6)).toBe("13 km");
  });

  it("sorts points nearest first, and keeps the order without a location", () => {
    const fromPlan3000 = { lat: -17.806, lng: -63.118 };
    expect(sortByDistance(APP_DATA.points, fromPlan3000)[0].id).toBe("pt-plan3000");
    expect(sortByDistance(APP_DATA.points, null)).toBe(APP_DATA.points);
  });

  it("places every example point in Santa Cruz", () => {
    expect(APP_DATA.points.every((p) => isNearSantaCruz(p.location))).toBe(true);
    expect(isNearSantaCruz({ lat: -16.5, lng: -68.15 })).toBe(false); // La Paz
  });

  it("builds a directions link without an API key", () => {
    expect(directionsUrl({ lat: -17.78, lng: -63.18 })).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=-17.78,-63.18",
    );
  });
});
