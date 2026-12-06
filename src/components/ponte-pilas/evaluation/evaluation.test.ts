import { describe, expect, it } from "vitest";
import { ASSISTANT_CATEGORIES, HAZARD_TIPS, applySafetyRules, classifyByRules } from "../assistant";
import { EVAL_CASES } from "./cases";
import { outcomeOf, runCases } from "./metrics";
import { renderReport } from "./report";

const rules = (c: (typeof EVAL_CASES)[number]) => Promise.resolve({ result: classifyByRules(c.text, undefined, c.lang), ms: 0 });

describe("AI evaluation set", () => {
  it("is well formed", () => {
    const ids = EVAL_CASES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of EVAL_CASES) {
      expect(c.expected.length).toBeGreaterThan(0);
      for (const category of c.expected) expect(ASSISTANT_CATEGORIES).toContain(category);
    }
    expect(EVAL_CASES.filter((c) => c.hazardous).length).toBeGreaterThanOrEqual(8);
  });

  it("measures the basic rules (the approach without AI)", async () => {
    const summary = await runCases("Reglas", EVAL_CASES, rules);
    expect(summary.cases).toBe(EVAL_CASES.length);
    // Baseline, not a target: the report compares it with Gemini.
    expect(summary.accuracy).toBeGreaterThan(0.4);
    expect(summary.hazard.recall).toBeGreaterThan(0.5);
  });

  it("counts the safety rules overriding the model", () => {
    const c = EVAL_CASES.find((x) => x.id === "P01")!;
    const raw = { category: "pilas" as const, itemName: "Batería", hazardous: false, confidence: "alta" as const, explanation: "Es una batería.", tips: ["Ábrela con cuidado"] };
    const result = applySafetyRules({ ...raw, source: "gemini" }, c.text);
    const outcome = outcomeOf(c, { result, raw, ms: 900 });
    expect(outcome.hazardAddedByRules).toBe(true);
    expect(outcome.droppedTips).toEqual(["Ábrela con cuidado"]);
    expect(result.tips).toEqual(HAZARD_TIPS);
  });

  it("writes a report that marks the AI as pending without a key", async () => {
    const summary = await runCases("Reglas", EVAL_CASES, rules);
    const report = renderReport({ rules: summary, ai: null, model: "gemini", date: "hoy" });
    expect(report).toContain("Qué módulos usan IA");
    expect(report).toContain("pendiente");
    expect(report).toContain("| P01 |");
  });
});
