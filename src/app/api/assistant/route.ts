import {
  MODEL_RESPONSE_SCHEMA,
  SYSTEM_INSTRUCTION,
  assistantRequestSchema,
  classifyByRules,
  fromModel,
  modelOutputSchema,
  type AssistantRequest,
  type AssistantResult,
} from "@/components/ponte-pilas/assistant";
import { translate, type Lang } from "@/components/ponte-pilas/i18n";
import { generateJson, geminiConfigured } from "@/lib/gemini";

/**
 * POST /api/assistant — classifies a waste item from a description and/or a photo.
 * The Gemini key stays on the server. Without a key, or if Gemini fails, the basic
 * rules answer, so the app always gets a usable result.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: translate(langOf(request), "Solicitud inválida") }, { status: 400 });
  }
  const parsed = assistantRequestSchema.safeParse(body);
  if (!parsed.success) {
    const lang = langOf(request, body);
    return Response.json({ error: translate(lang, parsed.error.issues[0]?.message ?? "Solicitud inválida") }, { status: 400 });
  }
  const input = parsed.data;

  if (!geminiConfigured()) {
    return Response.json(fallback(input, translate(input.lang, "El asistente con IA no está configurado: respondemos con reglas básicas.")));
  }

  try {
    return Response.json(await askGemini(input));
  } catch (error) {
    console.warn("[assistant] Gemini failed, using rules:", error instanceof Error ? error.message : error);
    return Response.json(fallback(input, translate(input.lang, "La IA no respondió a tiempo: te mostramos una sugerencia básica.")));
  }
}

function fallback(input: AssistantRequest, notice: string): AssistantResult {
  if (!input.text) {
    // A photo alone cannot be read without the AI.
    return {
      ...classifyByRules("", notice, input.lang),
      notice: `${notice} ${translate(input.lang, "Para fotos hace falta la IA: escribe qué es el objeto.")}`,
    };
  }
  return classifyByRules(input.text, notice, input.lang);
}

async function askGemini(input: AssistantRequest): Promise<AssistantResult> {
  const parts: object[] = [
    { text: input.text ? `Descripción del vecino: ${input.text}` : "El vecino solo envió una foto." },
  ];
  if (input.lang === "en") parts.push({ text: "Responde en inglés: itemName, explanation y tips en inglés sencillo." });
  if (input.image) parts.push({ inlineData: { mimeType: input.image.mimeType, data: input.image.data } });

  const json = await generateJson({ system: SYSTEM_INSTRUCTION, parts, schema: MODEL_RESPONSE_SCHEMA });
  return fromModel(modelOutputSchema.parse(json), input.text, input.lang);
}

/** Language for an error, before the body is validated. */
function langOf(request: Request, body?: unknown): Lang {
  const fromBody = (body as { lang?: unknown } | null)?.lang;
  if (fromBody === "en" || fromBody === "es") return fromBody;
  return request.headers.get("accept-language")?.toLowerCase().startsWith("en") ? "en" : "es";
}
