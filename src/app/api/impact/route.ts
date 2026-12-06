import {
  NARRATIVE_SCHEMA,
  NARRATIVE_SYSTEM,
  checkNarrative,
  narrativePrompt,
  narrativeRequestSchema,
  templateNarrative,
  type Narrative,
} from "@/components/ponte-pilas/impact-narrative";
import { generateJson, geminiConfigured } from "@/lib/gemini";

/**
 * POST /api/impact — turns the fixed impact figures of a delivery (or of all of them) into a
 * short local message. Gemini only rewords; without it, or if its text breaks a rule, the
 * template answers.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  const parsed = narrativeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Solicitud inválida" }, { status: 400 });
  }
  const input = parsed.data;
  if (!geminiConfigured()) return Response.json(templateNarrative(input));

  try {
    const output = await generateJson({
      system: NARRATIVE_SYSTEM,
      parts: [{ text: narrativePrompt(input) }],
      schema: NARRATIVE_SCHEMA,
      maxOutputTokens: 300,
      temperature: 0.6,
    });
    const message = checkNarrative(output, input);
    if (!message) {
      console.warn("[impact] Gemini text rejected by the checks, using the template");
      return Response.json(templateNarrative(input));
    }
    return Response.json({ message, source: "gemini" } satisfies Narrative);
  } catch (error) {
    console.warn("[impact] Gemini failed, using the template:", error instanceof Error ? error.message : error);
    return Response.json(templateNarrative(input));
  }
}
