/**
 * "¿Qué es esto y dónde lo llevo?": shared by the API route and the app.
 * Gemini only suggests a category and explains it. These rules have the last word on
 * safety: hazardous signs always win, and the safety tips are fixed, never generated.
 */
import { z } from "zod";
import type { WasteKey } from "./data";
import { translate, type Lang } from "./i18n";

export const ASSISTANT_CATEGORIES = ["pilas", "electronicos", "focos", "aceite", "otro", "desconocido"] as const;
export type AssistantCategory = (typeof ASSISTANT_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<AssistantCategory, string> = {
  pilas: "Pilas y baterías",
  electronicos: "Aparatos electrónicos",
  focos: "Focos / fluorescentes",
  aceite: "Aceite usado de cocina",
  otro: "No lo reciben estos puntos",
  desconocido: "No pudimos identificarlo",
};

/** The delivery form's waste type for each category the points accept. */
export const FORM_WASTE_TYPE: Partial<Record<AssistantCategory, string>> = {
  pilas: "Pilas y baterías",
  electronicos: "Aparatos electrónicos",
  focos: "Focos / fluorescentes",
  aceite: "Aceite usado de cocina",
};

export function acceptedWaste(category: AssistantCategory): WasteKey | null {
  return category === "otro" || category === "desconocido" ? null : category;
}

export type AssistantResult = {
  category: AssistantCategory;
  itemName: string;
  hazardous: boolean;
  confidence: "alta" | "media" | "baja";
  explanation: string;
  tips: string[];
  source: "gemini" | "reglas";
  /** Why the basic rules answered instead of the AI, when that happened. */
  notice?: string;
};

/** What the model must return. Anything else is discarded and the rules answer. */
export const modelOutputSchema = z.object({
  category: z.enum(ASSISTANT_CATEGORIES),
  itemName: z.string().trim().min(1).max(80),
  hazardous: z.boolean(),
  confidence: z.enum(["alta", "media", "baja"]),
  explanation: z.string().trim().min(1).max(500),
  tips: z.array(z.string().trim().min(1).max(160)).max(3),
});
export type ModelOutput = z.infer<typeof modelOutputSchema>;

/** Same shape for Gemini's structured output (OpenAPI subset). */
export const MODEL_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    category: { type: "STRING", enum: [...ASSISTANT_CATEGORIES] },
    itemName: { type: "STRING", description: "Nombre corto del objeto, en español" },
    hazardous: { type: "BOOLEAN", description: "true si hay batería hinchada, sulfatada, rota o con fugas" },
    confidence: { type: "STRING", enum: ["alta", "media", "baja"] },
    explanation: { type: "STRING", description: "Una o dos frases simples para un vecino" },
    tips: { type: "ARRAY", items: { type: "STRING" }, maxItems: 3 },
  },
  required: ["category", "itemName", "hazardous", "confidence", "explanation", "tips"],
  propertyOrdering: ["category", "itemName", "hazardous", "confidence", "explanation", "tips"],
} as const;

export const SYSTEM_INSTRUCTION = `Eres el asistente de Ponte Pilas, un servicio ciudadano de acopio de residuos especiales en Santa Cruz de la Sierra, Bolivia.
Recibes una descripción y/o una foto de algo que un vecino quiere desechar. Clasifícalo en UNA categoría:
- "pilas": pilas, baterías de celular, laptop, auto pequeño, power banks.
- "electronicos": celulares, computadoras, cargadores, cables, teclados, monitores pequeños, electrodomésticos pequeños.
- "focos": focos ahorradores, tubos fluorescentes, focos LED.
- "aceite": aceite de cocina usado.
- "otro": residuos que estos puntos no reciben (medicamentos, pintura, llantas, escombros, basura común, etc.).
- "desconocido": si no se puede identificar.
Marca hazardous=true si hay señales de batería hinchada, sulfatada, rota, caliente o con fugas.
Responde en español sencillo, sin tecnicismos (o en inglés sencillo si se te pide responder en inglés). Nunca indiques abrir, desarmar, perforar, cortar, quemar ni reparar baterías o aparatos.
No afirmes que algo será reciclado ni des certificaciones. Si dudas, usa confidence "baja".`;

/* ---------------------------------------------------------------------------
 * Rules: the fallback classifier and the safety guard
 * ------------------------------------------------------------------------- */

const strip = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

const HAZARD_PATTERN =
  /hinchad|inflad|abombad|sulfat|fuga|derram|gotea|liquido|quemad|caliente|humo|rota|roto|perforad|golpead|swollen|bulging|puffy|leak|corrod|burn|hot\b|smok|broken|crack|punctur|damaged/;

/** Order matters: "batería de laptop" is a battery, not electronics. */
const KEYWORDS: [AssistantCategory, RegExp][] = [
  ["aceite", /aceite|fritura|grasa de cocina|cooking oil|frying oil|\boil\b|grease/],
  ["pilas", /\bpila|bateria|power ?bank|acumulador|litio|\baa+\b|\b9 ?v\b|batter|lithium/],
  ["focos", /foco|fluorescente|bombilla|\bled\b|lampara|tubo|light ?bulb|\bbulb|lamp|\btube/],
  [
    "electronicos",
    /celular|telefono|smartphone|laptop|computador|notebook|tablet|cargador|cable|teclado|mouse|monitor|impresora|router|radio|televisor|\btv\b|parlante|audifono|consola|microondas|licuadora|plancha|electronic|phone|computer|charger|keyboard|printer|speaker|headphone|console|microwave|blender|\biron\b/,
  ],
  [
    "otro",
    /medicament|remedio|pintura|solvente|llanta|neumatico|escombro|vidrio|jeringa|insecticida|veneno|medicine|medication|pills|paint|solvent|tire|tyre|rubble|glass|syringe|poison/,
  ],
];

export const FIXED_TIPS: Record<AssistantCategory, string[]> = {
  pilas: ["Guárdalas en un frasco o bolsa cerrada, lejos del calor.", "Cubre los polos con cinta adhesiva."],
  electronicos: ["Borra tus datos personales antes de entregarlo.", "Llévalo seco y sin bolsas rotas."],
  focos: ["Envuélvelos en papel periódico o cartón para que no se rompan."],
  aceite: ["Déjalo enfriar, cuélalo y guárdalo en una botella con tapa rosca."],
  otro: ["Consulta con la Alcaldía o tu farmacia por un punto adecuado para este residuo."],
  desconocido: ["Describe el objeto con más detalle o prueba con una foto más clara."],
};

/** Never generated: shown as is whenever the waste looks hazardous. */
export const HAZARD_TIPS = [
  "No la perfores, no la aplastes y no intentes abrirla.",
  "Aísla los polos con cinta y guárdala sola en una bolsa plástica cerrada.",
  "Entrégala en mano y avisa que está dañada.",
];

const UNSAFE_TIP =
  /abr[ie]|desarm|perfor|cort[ae]|quem|aplast|repar|desmont|pinch|tira(la|r) a la basura|\bopen|disassembl|take (it )?apart|punctur|\bcut|burn|crush|repair|fix it|throw (it )?(away|in the trash)/;

/** True when a tip suggests something dangerous (opening, puncturing, burning...). */
export function isUnsafeTip(tip: string): boolean {
  return UNSAFE_TIP.test(strip(tip));
}

export function classifyByRules(text: string, notice?: string, lang: Lang = "es"): AssistantResult {
  const t = strip(text);
  const match = KEYWORDS.find(([, pattern]) => pattern.test(t));
  const category = match ? match[0] : "desconocido";
  const hazardous = HAZARD_PATTERN.test(t) && (category === "pilas" || category === "electronicos");
  return applySafetyRules(
    {
      category,
      itemName: text.trim().slice(0, 60) || translate(lang, "Objeto sin descripción"),
      hazardous,
      confidence: match ? "media" : "baja",
      explanation: match
        ? translate(lang, "Por la descripción, parece {category}.", { category: translate(lang, CATEGORY_LABEL[category]).toLowerCase() })
        : translate(lang, "No reconocimos el objeto por la descripción."),
      tips: FIXED_TIPS[category],
      source: "reglas",
      notice,
    },
    text,
    lang,
  );
}

/**
 * The last word on safety, whoever classified: hazard words in the citizen's text mark the
 * waste as hazardous, hazardous waste gets the fixed tips, and unsafe advice is dropped.
 */
export function applySafetyRules(result: AssistantResult, text: string, lang: Lang = "es"): AssistantResult {
  const t = strip(text);
  const hazardous =
    result.hazardous || (HAZARD_PATTERN.test(t) && (result.category === "pilas" || result.category === "electronicos"));
  // The fixed tips are written in Spanish and translated; the model already writes in the chosen language.
  const fixed = (tips: string[]) => tips.map((tip) => translate(lang, tip));
  const tips = hazardous
    ? fixed(HAZARD_TIPS)
    : result.tips.filter((tip) => !isUnsafeTip(tip)).slice(0, 3);
  return { ...result, hazardous, tips: tips.length ? tips : fixed(FIXED_TIPS[result.category]) };
}

export function fromModel(output: ModelOutput, text: string, lang: Lang = "es"): AssistantResult {
  return applySafetyRules({ ...output, source: "gemini" }, text, lang);
}

/* ---------------------------------------------------------------------------
 * Request validation (API route)
 * ------------------------------------------------------------------------- */

export const MAX_TEXT = 500;
/** About 4 MB of image once decoded; the app resizes photos well below this. */
export const MAX_IMAGE_BASE64 = 5_600_000;

export const assistantRequestSchema = z
  .object({
    text: z.string().trim().max(MAX_TEXT).optional().default(""),
    lang: z.enum(["es", "en"]).optional().default("es"),
    image: z
      .object({
        mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
        data: z.string().min(1).max(MAX_IMAGE_BASE64).regex(/^[A-Za-z0-9+/=]+$/),
      })
      .optional(),
  })
  .refine((value) => value.text.length > 0 || value.image, { message: "Escribe una descripción o sube una foto" });
export type AssistantRequest = z.infer<typeof assistantRequestSchema>;
