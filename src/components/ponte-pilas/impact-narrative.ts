/**
 * Impact messages: the AI turns the fixed impact figures of one item into a short local
 * message, shown where the citizen is (assistant, registration, tracking). It can only
 * reword: a text with numbers that are not in the facts, or that promises recycling, is
 * discarded and the template answers instead.
 */
import { z } from "zod";
import { WATER_LITERS_PER_OIL_LITER, allowedNumbers, deliveryMessage, usesOnlyFacts, type DeliveryFacts } from "./impact";

export const narrativeRequestSchema = z.object({
  waste: z.enum(["pilas", "electronicos", "focos", "aceite"]),
  amount: z.object({ value: z.number().positive().max(200), unit: z.enum(["litros", "unidades"]) }),
  hazardous: z.boolean(),
  barrio: z.string().trim().min(1).max(60),
  /** "antes": the citizen is about to deliver; "despues": the waste was already handed over. */
  moment: z.enum(["antes", "despues"]),
  lang: z.enum(["es", "en"]).optional().default("es"),
});
export type NarrativeRequest = z.input<typeof narrativeRequestSchema>;

export type Narrative = { message: string; source: "gemini" | "plantilla" };

/** The facts the message is built from. Water is always recomputed here, never trusted. */
export function factsOf(request: NarrativeRequest): DeliveryFacts {
  const { waste, amount, hazardous, barrio } = request;
  return { waste, amount, hazardous, barrio, waterLiters: waste === "aceite" ? Math.round(amount.value * WATER_LITERS_PER_OIL_LITER) : 0 };
}

export function templateNarrative(request: NarrativeRequest): Narrative {
  return { message: deliveryMessage(factsOf(request), request.lang ?? "es"), source: "plantilla" };
}

export const NARRATIVE_SYSTEM = `Eres el asistente de Ponte Pilas, un servicio ciudadano de residuos especiales en Santa Cruz de la Sierra, Bolivia.
Recibes cifras YA CALCULADAS sobre un residuo de un vecino. Escribe un mensaje breve sobre el impacto real y local de entregarlo bien, en español sencillo y cálido.
Reglas:
- Máximo 2 frases y 280 caracteres. Habla de tú.
- Si el momento es "antes", el vecino todavía no lo entregó: cuéntale lo que su entrega puede evitar. Si es "despues", ya lo entregó: agradécele y cuéntale lo que evitó.
- Usa SOLO las cifras recibidas, tal cual. No inventes, no redondees ni calcules cifras nuevas. Puedes no usar alguna.
- Escribe los miles con punto y los decimales con coma (1.500 litros, 1,5 L).
- Si el idioma pedido es "en", escribe el mensaje en inglés sencillo, con miles con coma y decimales con punto (1,500 liters, 1.5 L).
- Usa referencias de Santa Cruz cuando encajen: los acuíferos que dan agua a la ciudad, el río Piraí, los canales de drenaje, el barrio indicado.
- Sé prudente: di "hasta" o "puede" con las cifras de agua. Nunca afirmes que algo fue o será reciclado ni des certificaciones.
- No hables de puntos, premios, retos ni concursos.`;

export const NARRATIVE_SCHEMA = {
  type: "OBJECT",
  properties: { message: { type: "STRING", description: "Mensaje de impacto, máximo 2 frases" } },
  required: ["message"],
} as const;

const modelSchema = z.object({ message: z.string().trim().min(10).max(320) });
const FORBIDDEN = /recicl(ad|ar[aá])|recycled|will be recycled|certific|garantiz|guarante|100 ?%/i;

/** The AI text if it passes every check, otherwise null (and the template answers). */
export function checkNarrative(output: unknown, request: NarrativeRequest): string | null {
  const parsed = modelSchema.safeParse(output);
  if (!parsed.success) return null;
  const { message } = parsed.data;
  if (FORBIDDEN.test(message)) return null;
  if (!usesOnlyFacts(message, allowedNumbers(factsOf(request)))) return null;
  return message;
}

export function narrativePrompt(request: NarrativeRequest): string {
  return `Idioma: ${request.lang ?? "es"}. Momento: ${request.moment}. Cifras (JSON): ${JSON.stringify(factsOf(request))}\nMensaje de referencia (puedes mejorarlo): ${templateNarrative(request).message}`;
}
