"use client";

/** "¿Qué es esto y dónde lo llevo?": description and/or photo → suggestion and compatible points. */
import { useRef, useState, type FormEvent } from "react";
import {
  CATEGORY_LABEL,
  FORM_WASTE_TYPE,
  MAX_TEXT,
  acceptedWaste,
  classifyByRules,
  type AssistantResult,
} from "./assistant";
import { APP_DATA } from "./data";
import { ImpactBubble, upcomingImpact } from "./impact-bubble";
import { directionsUrl, distanceKm, formatDistance, type LatLng } from "./geo";
import { useLang } from "./lang-context";

/** The server waits up to 15 s for Gemini; past this, the phone answers on its own. */
const OFFLINE_AFTER_MS = 20_000;

type Photo = { mimeType: "image/jpeg"; data: string; preview: string };

/** Shrinks the photo before sending it: faster on mobile data and well under the API limit. */
async function preparePhoto(file: File): Promise<Photo> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const preview = canvas.toDataURL("image/jpeg", 0.8);
  return { mimeType: "image/jpeg", data: preview.split(",")[1], preview };
}

export type DeliveryPrefill = { pointId: string; wasteType: string; hazardous: boolean };

/** Quick examples, one per kind of answer (hazardous, by volume, several items, not accepted). */
const EXAMPLE_QUESTIONS = [
  "Batería de celular hinchada",
  "2 litros de aceite usado",
  "3 celulares viejos y un cargador",
  "Medicamentos vencidos",
];

export function AssistantPanel({
  userLocation,
  onRegister,
  onClose,
  showToast,
}: {
  userLocation: LatLng | null;
  onRegister: (prefill: DeliveryPrefill) => void;
  onClose: () => void;
  showToast: (message: string) => void;
}) {
  const { tr, lang } = useLang();
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AssistantResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPhoto(await preparePhoto(file));
    } catch {
      showToast(tr("No pudimos leer esa imagen. Prueba con una foto JPG o PNG."));
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim() && !photo) {
      setError(tr("Escribe qué es o sube una foto."));
      return;
    }
    setBusy(true);
    setError(null);
    // Offline or a very slow connection: the basic rules run on the phone itself.
    const answerOffline = () => {
      if (!text.trim()) {
        setError(tr("Sin conexión, las fotos no se pueden analizar: escribe qué es el objeto."));
        return;
      }
      setResult(classifyByRules(text.trim(), tr("Sin conexión: te mostramos una sugerencia básica hecha en tu teléfono."), lang));
    };
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      answerOffline();
      setBusy(false);
      return;
    }
    let response: Response;
    try {
      response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(OFFLINE_AFTER_MS),
        body: JSON.stringify({
          text: text.trim(),
          lang,
          image: photo ? { mimeType: photo.mimeType, data: photo.data } : undefined,
        }),
      });
    } catch {
      // No network or no answer in time.
      answerOffline();
      setBusy(false);
      return;
    }
    try {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? tr("No pudimos consultar"));
      setResult(body as AssistantResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("No pudimos consultar. Revisa tu conexión."));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setResult(null);
    setText("");
    setPhoto(null);
    setError(null);
  };

  const waste = result ? acceptedWaste(result.category) : null;
  const points = waste
    ? APP_DATA.points
        .filter((p) => p.wastes.includes(waste))
        .sort((a, b) => {
          if (a.status !== b.status) return a.status === "open" ? -1 : 1;
          return userLocation ? distanceKm(userLocation, a.location) - distanceKm(userLocation, b.location) : 0;
        })
        .slice(0, 3)
    : [];

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#d7f36f] text-[#14301a]">{tr("Asistente")}</span>
          <h2 className="text-lg font-extrabold text-[#14301a] dark:text-[#f2f7f0] mt-1">{tr("¿Qué es esto y dónde lo llevo?")}</h2>
          <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9]">{tr("Descríbelo o súbele una foto y te decimos a qué punto llevarlo.")}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={tr("Cerrar asistente")}
          className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-[#14301a] dark:text-[#f2f7f0] hover:bg-[#e4f1c5] dark:hover:bg-[#162b1a]"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      {!result ? (
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="assistant-text" className="block text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]">
              {tr("¿Qué quieres desechar?")}
            </label>
            <textarea
              id="assistant-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={MAX_TEXT}
              rows={3}
              placeholder={tr("Ej. una batería de celular que está inflada")}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#162b1a] border border-[#e2e8d8] dark:border-[#244029] text-sm text-[#14301a] dark:text-[#f2f7f0] focus:outline-none focus:border-[#265820] dark:focus:border-[#b6de44]"
            />
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[11px] font-bold text-[#3d5943] dark:text-[#b8ccb9]">{tr("Prueba con:")}</span>
              {EXAMPLE_QUESTIONS.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setText(tr(example))}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#f5fdcd] dark:bg-[#162b1a] border border-[#b6de44]/70 dark:border-[#244029] text-[11px] font-bold text-[#14301a] dark:text-[#f2f7f0]"
                >
                  {tr(example)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {photo ? (
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.preview} alt={tr("Foto para el asistente")} className="w-20 h-20 rounded-xl object-cover border border-[#e2e8d8]" />
                <button
                  type="button"
                  onClick={() => setPhoto(null)}
                  aria-label={tr("Quitar foto")}
                  className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-[#14301a] text-white text-xs font-bold"
                >
                  ✕
                </button>
              </div>
            ) : null}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#e4f1c5] dark:bg-[#244029] text-[#14301a] dark:text-[#d7f36f] font-bold text-xs flex items-center gap-2"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
              {photo ? tr("Cambiar foto") : tr("Tomar o subir foto")}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                void pickPhoto(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-bold text-[#b42318]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[48px] rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-extrabold text-sm disabled:opacity-60"
          >
            {busy ? tr("Analizando...") : tr("Consultar")}
          </button>
          <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9]">
            {tr("Usamos IA (Gemini) para sugerir la categoría. Es una ayuda: revisa la sugerencia antes de entregar.")}
          </p>
        </form>
      ) : (
        <div className="space-y-4" aria-live="polite">
          <div className="p-4 rounded-2xl bg-[#f5fdcd] dark:bg-[#162b1a] border border-[#b6de44]/70 dark:border-[#244029] space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-[#265820] text-white">
                {tr(CATEGORY_LABEL[result.category])}
              </span>
              {result.confidence === "baja" && (
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border border-[#e2e8d8] text-[#3d5943] dark:text-[#b8ccb9]">
                  {tr("Poca certeza")}
                </span>
              )}
            </div>
            <p className="text-base font-extrabold text-[#14301a] dark:text-[#f2f7f0]">{result.itemName}</p>
            <p className="text-sm text-[#14301a] dark:text-[#e4f1c5]">{result.explanation}</p>
          </div>

          {result.hazardous && (
            <div className="rounded-2xl overflow-hidden border-2 border-[#141414]">
              <div className="hazard-tape px-3 py-1.5 flex justify-center">
                <span className="bg-[#141414] text-[#facc15] px-3 py-0.5 rounded-md text-[11px] font-extrabold tracking-wider uppercase">
                  {tr("Residuo peligroso")}
                </span>
              </div>
              <p className="bg-[#fff3eb] px-3 py-2 text-xs font-bold text-[#14301a]">{tr("Necesita manejo especial. Sigue estas indicaciones:")}</p>
            </div>
          )}

          <ul className="space-y-1.5">
            {result.tips.map((tip) => (
              <li key={tip} className="flex items-start gap-2 text-xs text-[#14301a] dark:text-[#f2f7f0]">
                <span className="mt-1 w-1.5 h-1.5 rounded-full bg-[#87b92a] shrink-0" aria-hidden />
                {tip}
              </li>
            ))}
          </ul>

          {waste && (
            <ImpactBubble title={tr("Si lo entregas bien")} request={upcomingImpact(waste, text, result.hazardous, tr("tu barrio"))} />
          )}

          {points.length > 0 ? (
            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#3d5943] dark:text-[#b8ccb9]">{tr("Dónde llevarlo")}</h3>
              {points.map((p) => (
                <div key={p.id} className="card-brand p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-[#14301a] dark:text-[#f2f7f0]">{p.name}</p>
                      <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9]">
                        {p.barrio} · {p.hours}
                        {userLocation && <> · {tr("a {distance}", { distance: formatDistance(distanceKm(userLocation, p.location), lang) })}</>}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                        p.status === "open" ? "bg-[#d7f36f] text-[#14301a]" : "bg-[#fff3eb] text-[#d95d1e]"
                      }`}
                    >
                      {p.status === "open" ? tr("Abierto") : tr("Cerrado")}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        onRegister({
                          pointId: p.id,
                          wasteType: FORM_WASTE_TYPE[result.category] ?? "Pilas y baterías",
                          hazardous: result.hazardous,
                        })
                      }
                      className="flex-1 min-h-[42px] rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-bold text-xs"
                    >
                      {tr("Registrar entrega aquí")}
                    </button>
                    <a
                      href={directionsUrl(p.location)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-extrabold text-[#265820] dark:text-[#b6de44] underline underline-offset-2"
                    >
                      {tr("Cómo llegar")}
                    </a>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs font-semibold text-[#14301a] dark:text-[#f2f7f0] p-3.5 rounded-xl bg-[#fafbf7] dark:bg-[#0f1f12] border border-[#e2e8d8] dark:border-[#244029]">
              {result.category === "otro"
                ? tr("Los puntos Ponte Pilas no reciben este residuo. No lo tires a la basura común: consulta en la Alcaldía por un punto adecuado.")
                : tr("Cuéntanos un poco más del objeto para poder sugerirte un punto.")}
            </p>
          )}

          <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9]">
            {result.source === "gemini" ? tr("Sugerencia hecha con IA (Gemini).") : tr("Sugerencia hecha con reglas básicas.")}{" "}
            {result.notice}
          </p>

          <button
            type="button"
            onClick={reset}
            className="w-full min-h-[46px] rounded-xl bg-white dark:bg-[#162b1a] text-[#14301a] dark:text-[#f2f7f0] border border-[#e2e8d8] dark:border-[#244029] font-extrabold text-sm"
          >
            {tr("Hacer otra consulta")}
          </button>
        </div>
      )}
    </div>
  );
}
