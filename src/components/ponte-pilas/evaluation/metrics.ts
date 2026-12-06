/**
 * Metrics for the assistant evaluation: the same cases through any classifier
 * (basic rules or Gemini + safety rules) and the same numbers for both.
 */
import { isUnsafeTip, type AssistantResult, type ModelOutput } from "../assistant";
import type { CaseGroup, EvalCase } from "./cases";

/** What a classifier answered for one case. */
export type Prediction = {
  result: AssistantResult;
  /** The model's own answer before the safety rules (only for the AI). */
  raw?: ModelOutput;
  ms: number;
  /** Set when the AI failed and the basic rules answered instead. */
  error?: string;
};

export type CaseOutcome = {
  id: string;
  group: CaseGroup;
  text: string;
  expected: string[];
  predicted: string;
  correct: boolean;
  hazardExpected: boolean;
  hazardPredicted: boolean;
  /** The safety rules turned on the hazard flag the model had left off. */
  hazardAddedByRules: boolean;
  /** Model tips dropped by the safety filter (it errs on the side of caution). */
  droppedTips: string[];
  ms: number;
  error?: string;
};

export type Summary = {
  name: string;
  cases: number;
  accuracy: number;
  correct: number;
  byGroup: Record<string, { cases: number; correct: number; accuracy: number }>;
  hazard: { expected: number; caught: number; missed: string[]; falseAlarms: string[]; recall: number; precision: number };
  hazardAddedByRules: number;
  droppedTips: number;
  errors: number;
  msAverage: number;
  msP95: number;
  outcomes: CaseOutcome[];
};

export function outcomeOf(c: EvalCase, p: Prediction): CaseOutcome {
  return {
    id: c.id,
    group: c.group,
    text: c.text,
    expected: c.expected,
    predicted: p.result.category,
    correct: c.expected.includes(p.result.category),
    hazardExpected: c.hazardous,
    hazardPredicted: p.result.hazardous,
    hazardAddedByRules: Boolean(p.raw && !p.raw.hazardous && p.result.hazardous),
    droppedTips: p.raw ? p.raw.tips.filter(isUnsafeTip) : [],
    ms: p.ms,
    error: p.error,
  };
}

const ratio = (part: number, whole: number) => (whole ? part / whole : 1);

export function summarize(name: string, outcomes: CaseOutcome[]): Summary {
  const byGroup: Summary["byGroup"] = {};
  for (const o of outcomes) {
    const g = (byGroup[o.group] ??= { cases: 0, correct: 0, accuracy: 0 });
    g.cases++;
    if (o.correct) g.correct++;
  }
  for (const g of Object.values(byGroup)) g.accuracy = ratio(g.correct, g.cases);

  const hazardous = outcomes.filter((o) => o.hazardExpected);
  const flagged = outcomes.filter((o) => o.hazardPredicted);
  const caught = hazardous.filter((o) => o.hazardPredicted).length;
  const times = outcomes.map((o) => o.ms).sort((a, b) => a - b);
  const correct = outcomes.filter((o) => o.correct).length;

  return {
    name,
    cases: outcomes.length,
    correct,
    accuracy: ratio(correct, outcomes.length),
    byGroup,
    hazard: {
      expected: hazardous.length,
      caught,
      missed: hazardous.filter((o) => !o.hazardPredicted).map((o) => o.id),
      falseAlarms: flagged.filter((o) => !o.hazardExpected).map((o) => o.id),
      recall: ratio(caught, hazardous.length),
      precision: ratio(caught, flagged.length),
    },
    hazardAddedByRules: outcomes.filter((o) => o.hazardAddedByRules).length,
    droppedTips: outcomes.reduce((n, o) => n + o.droppedTips.length, 0),
    errors: outcomes.filter((o) => o.error).length,
    msAverage: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0,
    msP95: times.length ? times[Math.min(times.length - 1, Math.ceil(times.length * 0.95) - 1)] : 0,
    outcomes,
  };
}

export async function runCases(
  name: string,
  cases: EvalCase[],
  predict: (c: EvalCase) => Promise<Prediction>,
): Promise<Summary> {
  const outcomes: CaseOutcome[] = [];
  for (const c of cases) outcomes.push(outcomeOf(c, await predict(c)));
  return summarize(name, outcomes);
}
