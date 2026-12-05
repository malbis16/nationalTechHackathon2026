import { describe, expect, it } from "vitest";
import { isLocale, matchLocale, switchLocalePath } from "./config";
import en from "./messages/en.json";
import es from "./messages/es.json";

function keysOf(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([key, value]) =>
    typeof value === "object" && value !== null
      ? keysOf(value, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

describe("i18n config", () => {
  it("recognizes supported locales only", () => {
    expect(isLocale("es")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("fr")).toBe(false);
  });

  it("matches Accept-Language by quality, falling back to Spanish", () => {
    expect(matchLocale("en-US,en;q=0.9")).toBe("en");
    expect(matchLocale("fr-FR,fr;q=0.9,en;q=0.5")).toBe("en");
    expect(matchLocale("es-BO,es;q=0.9,en;q=0.8")).toBe("es");
    expect(matchLocale("de")).toBe("es");
    expect(matchLocale(null)).toBe("es");
  });

  it("swaps the locale segment of a path", () => {
    expect(switchLocalePath("/es/lots", "en")).toBe("/en/lots");
    expect(switchLocalePath("/en", "es")).toBe("/es");
    expect(switchLocalePath("/lots", "en")).toBe("/en/lots");
  });

  it("keeps Spanish and English dictionaries in sync", () => {
    expect(keysOf(en).sort()).toEqual(keysOf(es).sort());
  });
});

describe("domain labels", () => {
  it("labels every enum value in both languages", async () => {
    const domain = await import("@/types/domain");
    const groups = {
      lotType: domain.LOT_TYPES,
      category: domain.LOT_CATEGORIES,
      condition: domain.LOT_CONDITIONS,
      separation: domain.SEPARATION_TYPES,
      expiryDateType: domain.EXPIRY_DATE_TYPES,
      humanInspection: domain.HUMAN_INSPECTION_STATUSES,
      source: domain.DATA_SOURCES,
      lotStatus: domain.LOT_STATUSES,
      operatorType: domain.OPERATOR_TYPES,
      availability: domain.OPERATOR_AVAILABILITY,
      assignmentStatus: domain.ASSIGNMENT_STATUSES,
      zone: domain.ZONES,
    } as const;

    for (const dict of [es, en]) {
      for (const [group, values] of Object.entries(groups)) {
        const labels = dict.domain[group as keyof typeof groups] as Record<string, string>;
        expect(Object.keys(labels).sort()).toEqual([...values].sort());
      }
    }
  });
});
