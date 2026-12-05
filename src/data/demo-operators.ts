import type { Operator } from "@/types";

/**
 * Fictitious operators for the demo. They do not represent real organizations,
 * and their capacities are illustrative values, not real availability.
 */
export const demoOperators: Operator[] = [
  {
    id: "demo-op-centro-solidario",
    name: "Centro Solidario Demo",
    type: "food_recovery",
    acceptedCategories: ["fruits", "vegetables", "bakery", "dairy", "packaged_goods"],
    acceptedConditions: ["good", "near_expiry"],
    requiresSeparatedMaterial: true,
    rejectsReportedContamination: true,
    maxCapacityKg: 500,
    committedKg: 150,
    availability: "confirmed",
    active: true,
    isDemo: true,
    zone: "centro",
  },
  {
    id: "demo-op-compostera-verde",
    name: "Compostera Verde Demo",
    type: "composting",
    acceptedCategories: ["fruits", "vegetables", "vegetable_scraps", "garden_waste"],
    acceptedConditions: ["good", "near_expiry", "damaged", "spoiled"],
    requiresSeparatedMaterial: true,
    rejectsReportedContamination: true,
    maxCapacityKg: 1000,
    committedKg: 400,
    availability: "confirmed",
    active: true,
    isDemo: true,
    zone: "sur",
  },
  {
    // Nearly full on purpose: covers the "operator without capacity" scenario.
    id: "demo-op-biotransformacion",
    name: "BioTransformación Demo",
    type: "organic_processing",
    acceptedCategories: [
      "fruits",
      "vegetables",
      "bakery",
      "prepared_food",
      "vegetable_scraps",
      "mixed_organic",
    ],
    acceptedConditions: ["good", "near_expiry", "damaged", "spoiled"],
    requiresSeparatedMaterial: false,
    rejectsReportedContamination: true,
    maxCapacityKg: 250,
    committedKg: 200,
    availability: "confirmed",
    active: true,
    isDemo: true,
    zone: "norte",
  },
];
