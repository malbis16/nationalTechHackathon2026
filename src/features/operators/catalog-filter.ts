import type { DeliveryMode, Neighborhood, Operator, WasteCategory } from "@/types";

export type CatalogFilters = {
  category?: WasteCategory;
  service?: DeliveryMode;
  /** Located in the neighborhood, or picks up there. */
  neighborhood?: Neighborhood;
};

/**
 * Narrows the destinations catalog for browsing. This is not the compatibility engine:
 * it only reads what each operator declares, without judging a specific waste item.
 */
export function filterCatalog(operators: readonly Operator[], filters: CatalogFilters): Operator[] {
  return operators.filter((op) => {
    if (filters.category && !op.acceptedCategories.includes(filters.category)) return false;
    if (filters.service === "dropoff" && !op.services.dropOff) return false;
    if (filters.service === "pickup" && !op.services.pickup) return false;
    if (filters.neighborhood) {
      const located = op.neighborhood === filters.neighborhood;
      const picksUp = op.services.pickup && (op.coverageNeighborhoods ?? []).includes(filters.neighborhood);
      if (!located && !picksUp) return false;
    }
    return true;
  });
}
