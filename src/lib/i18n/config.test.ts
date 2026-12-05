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
    expect(switchLocalePath("/es/waste", "en")).toBe("/en/waste");
    expect(switchLocalePath("/en", "es")).toBe("/es");
    expect(switchLocalePath("/waste", "en")).toBe("/en/waste");
  });

  it("keeps Spanish and English dictionaries in sync", () => {
    expect(keysOf(en).sort()).toEqual(keysOf(es).sort());
  });
});
