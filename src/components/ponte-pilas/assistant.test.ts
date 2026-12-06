import { describe, expect, it } from "vitest";
import { HAZARD_TIPS, applySafetyRules, assistantRequestSchema, classifyByRules, fromModel, modelOutputSchema } from "./assistant";

describe("rules classifier (fallback)", () => {
  it.each([
    ["Pilas AA usadas del control remoto", "pilas"],
    ["batería de laptop", "pilas"],
    ["Celular viejo que no prende", "electronicos"],
    ["tubo fluorescente quemado", "focos"],
    ["Aceite de la fritura del domingo", "aceite"],
    ["medicamentos vencidos", "otro"],
    ["una cosa rara", "desconocido"],
  ])("%s → %s", (text, category) => {
    const result = classifyByRules(text);
    expect(result.category).toBe(category);
    expect(result.source).toBe("reglas");
  });

  it("marks swollen or leaking batteries as hazardous with the fixed tips", () => {
    const result = classifyByRules("Batería de celular hinchada");
    expect(result.hazardous).toBe(true);
    expect(result.tips).toEqual(HAZARD_TIPS);
  });
});

describe("safety guard over the AI", () => {
  const base = {
    category: "pilas" as const,
    itemName: "Batería",
    hazardous: false,
    confidence: "alta" as const,
    explanation: "Es una batería.",
    tips: ["Ábrela para revisar las celdas", "Llévala al punto más cercano"],
  };

  it("drops unsafe advice", () => {
    const result = fromModel(base, "batería de celular");
    expect(result.tips).toEqual(["Llévala al punto más cercano"]);
    expect(result.source).toBe("gemini");
  });

  it("trusts the citizen's words about damage even if the AI missed it", () => {
    const result = fromModel(base, "la batería está inflada y gotea");
    expect(result.hazardous).toBe(true);
    expect(result.tips).toEqual(HAZARD_TIPS);
  });

  it("never fills tips with nothing", () => {
    const result = applySafetyRules({ ...base, tips: ["Desármala"], source: "gemini" }, "");
    expect(result.tips.length).toBeGreaterThan(0);
  });

  it("rejects model output outside the schema", () => {
    expect(modelOutputSchema.safeParse({ ...base, category: "reciclado" }).success).toBe(false);
  });
});

describe("request validation", () => {
  it("needs a description or a photo", () => {
    expect(assistantRequestSchema.safeParse({}).success).toBe(false);
    expect(assistantRequestSchema.safeParse({ text: "pilas" }).success).toBe(true);
    expect(
      assistantRequestSchema.safeParse({ image: { mimeType: "image/jpeg", data: "QUJD" } }).success,
    ).toBe(true);
  });

  it("refuses other file types and oversized text", () => {
    expect(assistantRequestSchema.safeParse({ image: { mimeType: "application/pdf", data: "QUJD" } }).success).toBe(false);
    expect(assistantRequestSchema.safeParse({ text: "x".repeat(501) }).success).toBe(false);
  });
});
