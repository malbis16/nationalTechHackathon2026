import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CATEGORY_LABEL, FIXED_TIPS, HAZARD_TIPS, classifyByRules } from "./assistant";
import { APP_DATA, PRESET_AVATARS, WASTE_META } from "./data";
import { EN } from "./i18n-en";
import { translate } from "./i18n";
import { deliveryMessage, formatNumber } from "./impact";
import { DEMO_CITIZEN, STATUS_HINT, STATUS_LABEL, demoDeliveries } from "./tracking";

const HERE = __dirname;
const SOURCES = [
  ...readdirSync(HERE)
    .filter((file) => /\.tsx?$/.test(file) && !file.endsWith(".test.ts") && !file.startsWith("i18n"))
    .map((file) => join(HERE, file)),
  join(HERE, "../../app/api/assistant/route.ts"),
];

/** Every literal text passed to tr("…"), trn("…") or translate(lang, "…") in the app. */
function literalKeys(): string[] {
  const keys = new Set<string>();
  const call = /\b(?:tr|trn)\(\s*"((?:[^"\\]|\\.)*)"|\btranslate\(\s*[\w.]+,\s*"((?:[^"\\]|\\.)*)"/g;
  for (const file of SOURCES) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(call)) keys.add(JSON.parse(`"${match[1] ?? match[2]}"`));
    // Lists whose items are translated where they are shown.
    for (const list of ["DESKTOP_NAV", "EXAMPLE_QUESTIONS"]) {
      const block = new RegExp(`const ${list}[^=]*=\\s*\\[([\\s\\S]*?)\\];`).exec(source)?.[1];
      if (block) for (const [, text] of block.matchAll(/(?:label: |^\s*)"([^"]+)"/gm)) keys.add(text);
    }
  }
  return [...keys];
}

/** Texts that come from the data and are translated when shown. */
function dataKeys(): string[] {
  const now = new Date("2026-12-05T12:00:00Z");
  return [
    ...Object.values(STATUS_LABEL),
    ...Object.values(STATUS_HINT),
    ...Object.values(CATEGORY_LABEL),
    ...Object.values(FIXED_TIPS).flat(),
    ...HAZARD_TIPS,
    ...Object.values(WASTE_META).flatMap((meta) => [meta.label, meta.short]),
    ...PRESET_AVATARS.map((avatar) => avatar.label),
    ...APP_DATA.campaigns.flatMap((c) => [c.title, c.summary, c.details, c.date, c.time, ...c.requirements, ...c.images.map((i) => i.alt)]),
    ...APP_DATA.points.flatMap((p) => [p.statusText, p.reference]),
    ...demoDeliveries(now).flatMap((d) => [d.wasteType, d.quantity, d.slot, d.address].filter((t): t is string => !!t)),
    DEMO_CITIZEN.name,
  ];
}

describe("i18n", () => {
  it("every text of the app has its English version", () => {
    const missing = [...new Set([...literalKeys(), ...dataKeys()])].filter((key) => !(key in EN));
    expect(missing).toEqual([]);
  });

  it("keeps the placeholders of each text", () => {
    const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    const broken = Object.entries(EN).filter(([es, en]) => names(es).join() !== names(en).join());
    expect(broken).toEqual([]);
  });

  it("translates with values and falls back to Spanish", () => {
    expect(translate("en", "Solicitud {code} cancelada", { code: "PP-ABC234" })).toBe(EN["Solicitud {code} cancelada"].replace("{code}", "PP-ABC234"));
    expect(translate("es", "Solicitud {code} cancelada", { code: "PP-ABC234" })).toBe("Solicitud PP-ABC234 cancelada");
    expect(translate("en", "Texto que no existe")).toBe("Texto que no existe");
  });

  it("answers the assistant rules and the impact messages in English", () => {
    const result = classifyByRules("Swollen phone battery", undefined, "en");
    expect(result.category).toBe("pilas");
    expect(result.hazardous).toBe(true);
    expect(result.tips).toEqual(HAZARD_TIPS.map((tip) => EN[tip]));
    expect(classifyByRules("2 liters of used cooking oil", undefined, "en").category).toBe("aceite");

    expect(formatNumber(1500, "en")).toBe("1,500");
    expect(formatNumber(1.5, "en")).toBe("1.5");
    const text = deliveryMessage({ waste: "aceite", amount: { value: 1.5, unit: "litros" }, hazardous: false, barrio: "Plan 3000", waterLiters: 1500 }, "en");
    expect(text).toContain("1,500 liters");
    expect(text).not.toMatch(/recycl/i);
  });
});
