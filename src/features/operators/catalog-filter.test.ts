import { describe, expect, it } from "vitest";
import { demoOperators } from "@/data/demo-operators";
import { filterCatalog } from "./catalog-filter";

const ids = (filters: Parameters<typeof filterCatalog>[1]) => filterCatalog(demoOperators, filters).map((op) => op.id);

describe("destinations catalog filter", () => {
  it("returns everything without filters", () => {
    expect(ids({})).toHaveLength(demoOperators.length);
  });

  it("keeps drop-off and pickup apart: a reception point does not pick up", () => {
    expect(ids({ service: "pickup" })).not.toContain("demo-op-centro-recepcion");
    expect(ids({ service: "dropoff" })).toContain("demo-op-centro-recepcion");
    expect(ids({ service: "dropoff" })).not.toContain("demo-op-ecorecoleccion");
  });

  it("filters by category", () => {
    expect(ids({ category: "batteries" }).sort()).toEqual(["demo-op-gestor-especializado", "demo-op-punto-pilas"]);
  });

  it("matches a neighborhood by location or by pickup coverage", () => {
    const urbari = ids({ neighborhood: "urbari" });
    expect(urbari).toContain("demo-op-ecorecoleccion"); // picks up there
    expect(urbari).not.toContain("demo-op-punto-pilas"); // located elsewhere, no pickup
    expect(ids({ neighborhood: "equipetrol" })).toContain("demo-op-punto-pilas"); // located there
  });
});
