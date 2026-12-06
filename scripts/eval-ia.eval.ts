/**
 * npm run eval:ia — runs every test case through the basic rules and through Gemini (the
 * same code the app uses) and writes docs/EVALUACION-IA.md and docs/evaluacion-ia.json.
 * Needs GEMINI_API_KEY in .env.local; without it, only the rules are measured.
 * EVAL_DELAY_MS spaces the calls (default 4500 ms, safe for the free tier).
 */
import { existsSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { classifyByRules } from "@/components/ponte-pilas/assistant";
import { EVAL_CASES, type EvalCase } from "@/components/ponte-pilas/evaluation/cases";
import { runCases, type Prediction } from "@/components/ponte-pilas/evaluation/metrics";
import { renderReport } from "@/components/ponte-pilas/evaluation/report";
import { classifyWithGemini } from "@/lib/assistant-ai";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const DELAY = Number(process.env.EVAL_DELAY_MS ?? 4500);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function rules(c: EvalCase): Promise<Prediction> {
  const start = performance.now();
  const result = classifyByRules(c.text, undefined, c.lang);
  return { result, ms: Math.round(performance.now() - start) };
}

async function gemini(c: EvalCase): Promise<Prediction> {
  await sleep(DELAY);
  for (let attempt = 1; ; attempt++) {
    const start = performance.now();
    try {
      const { raw, result } = await classifyWithGemini({ text: c.text, lang: c.lang });
      console.log(`${c.id} ${result.category}${result.hazardous ? " (peligroso)" : ""}`);
      return { raw, result, ms: Math.round(performance.now() - start) };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // Free tier: wait and retry once when the per-minute limit is reached.
      if (attempt === 1 && message.includes("429")) {
        console.log(`${c.id} límite de la API, reintentando en 30 s`);
        await sleep(30_000);
        continue;
      }
      console.log(`${c.id} falló la IA: ${message.slice(0, 120)}`);
      // What the app does when Gemini fails: the rules answer.
      return { result: classifyByRules(c.text, undefined, c.lang), ms: Math.round(performance.now() - start), error: message.slice(0, 200) };
    }
  }
}

it("evaluates the assistant: rules vs Gemini", async () => {
  const rulesSummary = await runCases("Reglas", EVAL_CASES, rules);
  const aiSummary = process.env.GEMINI_API_KEY ? await runCases("Gemini", EVAL_CASES, gemini) : null;
  if (!aiSummary) console.log("Sin GEMINI_API_KEY: solo se midieron las reglas.");

  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const date = new Date().toLocaleString("es-BO", { timeZone: "America/La_Paz" });
  writeFileSync("docs/EVALUACION-IA.md", renderReport({ rules: rulesSummary, ai: aiSummary, model, date }));
  writeFileSync("docs/evaluacion-ia.json", JSON.stringify({ model, date, rules: rulesSummary, gemini: aiSummary }, null, 2));

  const line = (s: typeof rulesSummary) => `${s.name}: categoría ${Math.round(s.accuracy * 100)} %, peligro ${s.hazard.caught}/${s.hazard.expected}`;
  console.log(line(rulesSummary));
  if (aiSummary) console.log(line(aiSummary));
});
