/**
 * The assistant's call to Gemini, shared by the API route and the AI evaluation
 * (npm run eval:ia), so the evaluation measures exactly what the app runs.
 */
import {
  MODEL_RESPONSE_SCHEMA,
  SYSTEM_INSTRUCTION,
  fromModel,
  modelOutputSchema,
  type AssistantRequest,
  type AssistantResult,
  type ModelOutput,
} from "@/components/ponte-pilas/assistant";
import { generateJson } from "@/lib/gemini";

/** Gemini's answer as is (raw) and after the safety rules (result: what the citizen sees). */
export async function classifyWithGemini(
  input: Pick<AssistantRequest, "text" | "lang" | "image">,
): Promise<{ raw: ModelOutput; result: AssistantResult }> {
  const parts: object[] = [
    { text: input.text ? `Descripción del vecino: ${input.text}` : "El vecino solo envió una foto." },
  ];
  if (input.lang === "en") parts.push({ text: "Responde en inglés: itemName, explanation y tips en inglés sencillo." });
  if (input.image) parts.push({ inlineData: { mimeType: input.image.mimeType, data: input.image.data } });

  const json = await generateJson({ system: SYSTEM_INSTRUCTION, parts, schema: MODEL_RESPONSE_SCHEMA });
  const raw = modelOutputSchema.parse(json);
  return { raw, result: fromModel(raw, input.text, input.lang) };
}
