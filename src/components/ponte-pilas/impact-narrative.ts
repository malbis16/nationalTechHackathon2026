/**
 * Impact narrative: the AI turns the fixed impact figures into a short local message.
 * It can only reword: a text with numbers that are not in the facts, or that promises
 * recycling, is discarded and the template answers instead.
 */
import { z } from "zod";
import {
  WATER_LITERS_PER_OIL_LITER,
  ZONES,
  allowedNumbers,
  deliveryMessage,
  summaryMessage,
  usesOnlyFacts,
  type DeliveryFacts,
  type SummaryFacts,
} from "./impact";

const wasteSchema = z.enum(["pilas", "electronicos", "focos", "aceite"]);
const count = z.number().min(0).max(100_000);

export const narrativeRequestSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("delivery"),
    waste: wasteSchema,
    amount: z.object({ value: z.number().positive().max(200), unit: z.enum(["litros", "unidades"]) }),
    hazardous: z.boolean(),
    barrio: z.string().trim().min(1).max(60),
  }),
  z.object({
    kind: z.literal("summary"),
    deliveries: count,
    oilLiters: count,
    pilas: count,
    electronicos: count,
    focos: count,
    hazardousReported: count,
    zone: z.enum(ZONES),
    challenge: z
      .object({ title: z.string().trim().max(80), remaining: count, task: z.string().trim().max(80) })
      .optional(),
  }),
]);
export type NarrativeRequest = z.infer<typeof narrativeRequestSchema>;

export type Narrative = { message: string; source: "gemini" | "plantilla" };

/** The facts the message is built from. Water is always recomputed here, never trusted. */
type ChallengeFacts = { title: string; remaining: number; task: string };

export function factsOf(request: NarrativeRequest): DeliveryFacts | (SummaryFacts & { challenge?: ChallengeFacts }) {
  if (request.kind === "delivery") {
    const { waste, amount, hazardous, barrio } = request;
    return { waste, amount, hazardous, barrio, waterLiters: waste === "aceite" ? Math.round(amount.value * WATER_LITERS_PER_OIL_LITER) : 0 };
  }
  const { deliveries, oilLiters, pilas, electronicos, focos, hazardousReported, zone, challenge } = request;
  return {
    deliveries,
    oilLiters,
    pilas,
    electronicos,
    focos,
    hazardousReported,
    zone,
    challenge,
    waterLiters: Math.round(oilLiters * WATER_LITERS_PER_OIL_LITER),
  };
}

export function templateNarrative(request: NarrativeRequest): Narrative {
  const facts = factsOf(request);
  const message = request.kind === "delivery" ? deliveryMessage(facts as DeliveryFacts) : summaryMessage(facts as SummaryFacts);
  return { message, source: "plantilla" };
}

export const NARRATIVE_SYSTEM = `Eres la voz de Ponte Pilas, un servicio ciudadano de residuos especiales en Santa Cruz de la Sierra, Bolivia.
Recibes cifras YA CALCULADAS sobre lo que entregó un vecino. Escribe un mensaje de impacto en español sencillo, cálido y local.
Reglas:
- Máximo 2 frases y 280 caracteres. Habla de tú.
- Usa SOLO las cifras recibidas, tal cual. No inventes, no redondees ni calcules cifras nuevas. Puedes no usar alguna.
- Escribe los miles con punto y los decimales con coma (1.500 litros, 1,5 L).
- Usa referencias de Santa Cruz cuando encajen: los acuíferos que dan agua a la ciudad, el río Piraí, los canales de drenaje, el barrio indicado.
- Sé prudente: di "hasta" o "puede" con las cifras de agua. Nunca afirmes que algo fue o será reciclado ni des certificaciones.
- Si hay un reto, puedes cerrar animando a completarlo.`;

export const NARRATIVE_SCHEMA = {
  type: "OBJECT",
  properties: { message: { type: "STRING", description: "Mensaje de impacto, máximo 2 frases" } },
  required: ["message"],
} as const;

const modelSchema = z.object({ message: z.string().trim().min(10).max(320) });
const FORBIDDEN = /recicl(ad|ar[aá])|certific|garantiz|100 ?%/i;

/** The AI text if it passes every check, otherwise null (and the template answers). */
export function checkNarrative(output: unknown, request: NarrativeRequest): string | null {
  const parsed = modelSchema.safeParse(output);
  if (!parsed.success) return null;
  const { message } = parsed.data;
  if (FORBIDDEN.test(message)) return null;
  if (!usesOnlyFacts(message, allowedNumbers(factsOf(request) as Record<string, unknown>))) return null;
  return message;
}

export function narrativePrompt(request: NarrativeRequest): string {
  const facts = factsOf(request);
  const label = request.kind === "delivery" ? "Una entrega confirmada" : "Resumen de todas las entregas confirmadas del vecino";
  return `${label}. Cifras (JSON): ${JSON.stringify(facts)}\nMensaje de referencia (puedes mejorarlo): ${templateNarrative(request).message}`;
}
