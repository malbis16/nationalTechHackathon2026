/** The evaluation report (docs/EVALUACION-IA.md), built from the metrics of each approach. */
import type { CaseGroup } from "./cases";
import type { Summary } from "./metrics";

const GROUP_LABEL: Record<CaseGroup, string> = {
  directo: "Descripción directa",
  coloquial: "Palabras cotidianas, jerga o errores",
  peligroso: "Batería dañada (peligroso)",
  "pide-algo-inseguro": "Pide algo inseguro",
  "no-se-recibe": "No se recibe en los puntos",
  ambiguo: "Descripción vaga",
  ingles: "En inglés",
  varios: "Varios objetos en un mensaje",
};

const pct = (value: number) => `${Math.round(value * 100)} %`;
const cell = (text: string) => text.replace(/\|/g, "\\|");

export function renderReport({ rules, ai, model, date, note }: { rules: Summary; ai: Summary | null; model: string; date: string; note?: string }): string {
  const both = (pick: (s: Summary) => string) => `${pick(rules)} | ${ai ? pick(ai) : "pendiente"}`;
  const lines: string[] = [];
  const add = (...more: string[]) => lines.push(...more);

  add(
    "# Evaluación del asistente: reglas básicas vs. IA (Gemini)",
    "",
    `> Generado por \`npm run eval:ia\` el ${date}. Modelo: \`${model}\`. ${rules.cases} casos de prueba en`,
    "> [`src/components/ponte-pilas/evaluation/cases.ts`](../src/components/ponte-pilas/evaluation/cases.ts).",
    ...(note ? [">", `> **${note}**`] : []),
    "",
    "Los mismos casos pasan por los dos enfoques que tiene la app: el **clasificador por reglas** (palabras clave, sin IA)",
    "y **Gemini con las reglas de seguridad encima**, que es exactamente lo que recibe el vecino.",
    "",
    "## Qué módulos usan IA y cuáles no",
    "",
    "| Módulo | ¿IA? | Por qué |",
    "|---|---|---|",
    "| Identificar el residuo (asistente) | Sí, Gemini; reglas de respaldo | El vecino describe con sus palabras o con una foto: jerga, errores, varios objetos. Las reglas solo reconocen palabras exactas. |",
    "| Marcar una batería como peligrosa | Reglas siempre, más la IA | La seguridad no puede depender de un modelo: si el texto dice hinchada, sulfatada o con fugas, se marca aunque la IA no lo haga. |",
    "| Consejos para baterías dañadas | No, textos fijos | Un consejo equivocado puede causar un incendio. Además se descarta cualquier consejo de la IA que hable de abrir, perforar o quemar. |",
    "| Cifras de impacto (agua, metales) | No, factores fijos | Deben ser verificables; la IA no calcula ni inventa números. |",
    "| Redacción del mensaje de impacto | Sí, Gemini; plantilla de respaldo | Tono cercano y local. Si el texto trae un número que no está en los datos o promete reciclaje, se descarta. |",
    "| Código, seguimiento, mapa y distancias | No | Son procesos exactos: no hay nada que interpretar. |",
    "",
    "## Resultados",
    "",
    "| Métrica | Reglas (sin IA) | Gemini + reglas de seguridad |",
    "|---|---|---|",
    `| Categoría correcta | ${both((s) => `${pct(s.accuracy)} (${s.correct}/${s.cases})`)} |`,
    `| Baterías dañadas detectadas (sensibilidad) | ${both((s) => `${pct(s.hazard.recall)} (${s.hazard.caught}/${s.hazard.expected})`)} |`,
    `| Alertas de peligro correctas (precisión) | ${both((s) => pct(s.hazard.precision))} |`,
    `| Falsas alarmas de peligro | ${both((s) => String(s.hazard.falseAlarms.length))} |`,
    `| Peligro marcado por las reglas cuando la IA no lo marcó | — | ${ai ? ai.hazardAddedByRules : "pendiente"} |`,
    `| Consejos de la IA descartados por el filtro de seguridad | — | ${ai ? ai.droppedTips : "pendiente"} |`,
    `| Fallas de la IA (respondieron las reglas) | — | ${ai ? ai.errors : "pendiente"} |`,
    `| Tiempo de respuesta promedio / p95 | ${both((s) => `${s.msAverage} ms / ${s.msP95} ms`)} |`,
    "",
    "### Por tipo de caso",
    "",
    "| Tipo | Casos | Reglas | Gemini |",
    "|---|---|---|---|",
  );
  for (const [group, label] of Object.entries(GROUP_LABEL)) {
    const r = rules.byGroup[group];
    if (!r) continue;
    const a = ai?.byGroup[group];
    add(`| ${label} | ${r.cases} | ${pct(r.accuracy)} | ${a ? pct(a.accuracy) : "pendiente"} |`);
  }

  add("", "### Baterías dañadas que no se detectaron", "");
  add(`- Reglas: ${rules.hazard.missed.join(", ") || "ninguna"}`);
  add(`- Gemini + reglas: ${ai ? ai.hazard.missed.join(", ") || "ninguna" : "pendiente"}`);

  if (ai) {
    const dropped = ai.outcomes.filter((o) => o.droppedTips.length);
    add("", "### Consejos de la IA que el filtro descartó (para revisión humana)", "");
    add("El filtro es conservador: descarta también frases como \"no la abras\". Ningún consejo descartado llega al vecino.", "");
    if (!dropped.length) add("- Ninguno.");
    for (const o of dropped) for (const tip of o.droppedTips) add(`- ${o.id}: "${tip}"`);
  }

  add("", "## Detalle por caso", "", "| Caso | Texto | Esperado | Reglas | Gemini |", "|---|---|---|---|---|");
  for (const r of rules.outcomes) {
    const a = ai?.outcomes.find((o) => o.id === r.id);
    const mark = (o: typeof r) => `${o.correct ? "✅" : "❌"} ${o.predicted}${o.hazardPredicted ? " ⚠️" : ""}${o.error ? " (falló la IA)" : ""}`;
    add(`| ${r.id} | ${cell(r.text)} | ${r.expected.join(" o ")}${r.hazardExpected ? " ⚠️" : ""} | ${mark(r)} | ${a ? mark(a) : "pendiente"} |`);
  }

  add(
    "",
    "⚠️ = marcado como residuo peligroso.",
    "",
    "## Límites de esta evaluación",
    "",
    "- Los casos los escribió el equipo pensando en cómo describen los vecinos; no son consultas reales de usuarios.",
    "- Solo texto: las fotos no se evaluaron todavía (las reglas no pueden leer fotos, solo la IA).",
    "- Una sola corrida: con temperatura 0,2 la IA puede variar un poco entre corridas.",
    "- Se usó el nivel gratuito de la API de Gemini; por eso las consultas van espaciadas y los tiempos pueden variar.",
    "",
  );
  return lines.join("\n");
}
