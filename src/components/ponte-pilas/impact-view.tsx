"use client";

/**
 * "Mi impacto": what the citizen's deliveries avoid in Santa Cruz.
 * Figures come from impact.ts; the AI only words them.
 */

import { useEffect, useState, useSyncExternalStore } from "react";
import { WASTE_META, type WasteKey } from "./data";
import { METHOD_NOTE, deliveryMessage, formatNumber, impactOf, summarize, type ImpactSummary } from "./impact";
import { templateNarrative, type Narrative, type NarrativeRequest } from "./impact-narrative";
import type { Delivery } from "./tracking";

/* ---------------------------------------------------------------------------
 * AI narrative, cached on this device so each message is asked for once
 * ------------------------------------------------------------------------- */

const NARRATIVE_CACHE_KEY = "ponte_pilas_scz_impact_text_v1";
const MAX_CACHED = 60;
let memoryCache: Map<string, Narrative> | null = null;
/** Bumped on every change so the components that read the cache re-render. */
let cacheVersion = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function cache(): Map<string, Narrative> {
  if (memoryCache) return memoryCache;
  memoryCache = new Map();
  try {
    const raw = typeof window !== "undefined" ? localStorage.getItem(NARRATIVE_CACHE_KEY) : null;
    if (raw) for (const [key, value] of Object.entries(JSON.parse(raw) as Record<string, Narrative>)) memoryCache.set(key, value);
  } catch {
    /* a broken cache is just ignored */
  }
  return memoryCache;
}

function remember(key: string, narrative: Narrative) {
  const map = cache();
  map.set(key, narrative);
  while (map.size > MAX_CACHED) map.delete(map.keys().next().value as string);
  try {
    localStorage.setItem(NARRATIVE_CACHE_KEY, JSON.stringify(Object.fromEntries(map)));
  } catch {
    /* storage full: it stays in memory */
  }
  cacheVersion++;
  listeners.forEach((listener) => listener());
}

/** The template right away; the AI text replaces it when (and if) it arrives. */
function useNarrative(request: NarrativeRequest | null): { narrative: Narrative | null; loading: boolean } {
  const key = request ? JSON.stringify(request) : null;
  /** The last request the server answered (with the AI or the template). */
  const [answered, setAnswered] = useState<string | null>(null);
  // The server render and hydration never read the device cache (-1), so they always match.
  const hydrated = useSyncExternalStore(subscribe, () => cacheVersion, () => -1) >= 0;

  useEffect(() => {
    if (!key || cache().get(key)?.source === "gemini") return;
    const controller = new AbortController();
    fetch("/api/impact", { method: "POST", headers: { "Content-Type": "application/json" }, body: key, signal: controller.signal })
      .then((res) => (res.ok ? (res.json() as Promise<Narrative>) : null))
      .then((narrative) => {
        // Only the AI text is worth keeping: the template is rebuilt locally anyway.
        if (narrative?.source === "gemini" && narrative.message) remember(key, narrative);
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setAnswered(key);
      });
    return () => controller.abort();
  }, [key]);

  if (!request || !key) return { narrative: null, loading: false };
  const cached = hydrated ? cache().get(key) : undefined;
  return { narrative: cached ?? templateNarrative(request), loading: !cached && answered !== key };
}

function NarrativeSource({ narrative, loading, light = false }: { narrative: Narrative; loading: boolean; light?: boolean }) {
  const tone = light ? "text-white/70" : "text-[#3d5943] dark:text-[#b8ccb9]";
  return (
    <p className={`text-[11px] font-semibold ${tone}`}>
      {loading ? "Redactando con IA..." : narrative.source === "gemini" ? "Mensaje redactado con IA (Gemini) a partir de cifras fijas" : "Mensaje automático"}
    </p>
  );
}

/* ---------------------------------------------------------------------------
 * Shared pieces
 * ------------------------------------------------------------------------- */

export const IconSprout = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 20h10" />
    <path d="M12 20v-8" />
    <path d="M12 12C12 8 9 5 4 5c0 4 3 7 8 7Z" />
    <path d="M12 12c0-3 2.5-6 7-6 0 3.5-2.5 6-7 6Z" />
  </svg>
);

function DemoNotice({ count, onRemove }: { count: number; onRemove?: () => void }) {
  if (count === 0) return null;
  return (
    <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9]">
      Incluye {count === 1 ? "1 entrega de ejemplo" : `${count} entregas de ejemplo`} (simuladas, no reales).
      {onRemove && (
        <>
          {" "}
          <button type="button" onClick={onRemove} className="font-extrabold underline underline-offset-2 text-[#265820] dark:text-[#b6de44]">
            Quitar ejemplos
          </button>
        </>
      )}
    </p>
  );
}

function summaryRequest(summary: ImpactSummary): NarrativeRequest {
  return {
    kind: "summary",
    deliveries: summary.deliveries,
    oilLiters: summary.oilLiters,
    pilas: summary.pilas,
    electronicos: summary.electronicos,
    focos: summary.focos,
    hazardousReported: summary.hazardousReported,
  };
}

const plural = (n: number, one: string, many: string) => `${formatNumber(n)} ${n === 1 ? one : many}`;

/* ---------------------------------------------------------------------------
 * Home card
 * ------------------------------------------------------------------------- */

export function ImpactHomeCard({ deliveries, onOpen }: { deliveries: Delivery[]; onOpen: () => void }) {
  const summary = summarize(deliveries);
  const { narrative, loading } = useNarrative(summaryRequest(summary));
  const chips = [
    summary.waterLiters > 0 && `Hasta ${formatNumber(summary.waterLiters)} L de agua protegida`,
    summary.pilas > 0 && plural(summary.pilas, "pila separada", "pilas separadas"),
    summary.electronicos + summary.focos > 0 && plural(summary.electronicos + summary.focos, "aparato o foco", "aparatos y focos"),
  ].filter(Boolean) as string[];

  return (
    <section aria-labelledby="impact-home-title" className="card-brand p-4 md:p-5 flex flex-col gap-3 md:flex-row md:items-center md:gap-6">
      <div className="flex-1 space-y-2">
        <p id="impact-home-title" className="text-[11px] font-extrabold uppercase tracking-wider text-[#265820] dark:text-[#87b92a] flex items-center gap-1.5">
          <IconSprout className="w-4 h-4" /> Tu impacto en Santa Cruz
        </p>
        {narrative && (
          <p className={`text-sm md:text-base font-extrabold text-[#14301a] dark:text-[#f2f7f0] leading-snug ${loading ? "opacity-70" : ""}`}>
            {narrative.message}
          </p>
        )}
        {chips.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {chips.map((chip) => (
              <span key={chip} className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-[#e4f1c5] dark:bg-[#244029] text-[#14301a] dark:text-[#f2f7f0]">
                {chip}
              </span>
            ))}
          </div>
        )}
        <DemoNotice count={summary.demoDeliveries} />
      </div>
      <button
        type="button"
        onClick={onOpen}
        className="min-h-[44px] px-4 rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-extrabold text-xs shrink-0"
      >
        Ver mi impacto
      </button>
    </section>
  );
}

/* ---------------------------------------------------------------------------
 * Section
 * ------------------------------------------------------------------------- */

const dateFormat = new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short" });

export function ImpactView({
  deliveries,
  onOpenDelivery,
  onNewDelivery,
  onRemoveExamples,
}: {
  deliveries: Delivery[];
  onOpenDelivery: (code: string) => void;
  onNewDelivery: () => void;
  onRemoveExamples: () => void;
}) {
  const summary = summarize(deliveries);
  const { narrative, loading } = useNarrative(summaryRequest(summary));

  const tiles: { label: string; value: string; hint: string }[] = [
    { label: "Entregas confirmadas", value: formatNumber(summary.deliveries), hint: "recibidas en un punto o recogidas" },
    { label: "Agua protegida", value: `hasta ${formatNumber(summary.waterLiters)} L`, hint: `con ${formatNumber(summary.oilLiters)} L de aceite entregado` },
    { label: "Pilas y baterías", value: formatNumber(summary.pilas), hint: "fuera de la basura común" },
    { label: "Aparatos y focos", value: formatNumber(summary.electronicos + summary.focos), hint: "con metales o mercurio, bien entregados" },
  ];

  return (
    <section id="view-impact" className="view-section mx-auto w-full max-w-6xl px-4 md:px-6 lg:px-8 pt-4 md:pt-8 pb-24 md:pb-12 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-3xl font-extrabold text-[#14301a] dark:text-[#f2f7f0]">Mi impacto</h1>
          <p className="text-xs md:text-sm text-[#3d5943] dark:text-[#b8ccb9] mt-0.5">Lo que tus entregas evitan en Santa Cruz.</p>
        </div>
        <button
          type="button"
          onClick={onNewDelivery}
          className="min-h-[44px] px-3.5 rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-bold text-xs"
        >
          Registrar una entrega
        </button>
      </div>

      {narrative && (
        <div className="rounded-2xl bg-[#265820] dark:bg-[#1a331f] text-white p-4 md:p-6 space-y-2" aria-live="polite">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#d7f36f]">Tu impacto en palabras</p>
          <p className={`text-base md:text-xl font-extrabold leading-snug ${loading ? "opacity-70" : ""}`}>{narrative.message}</p>
          <NarrativeSource narrative={narrative} loading={loading} light />
        </div>
      )}
      <DemoNotice count={summary.demoDeliveries} onRemove={onRemoveExamples} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="card-brand p-3.5 md:p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#3d5943] dark:text-[#b8ccb9]">{tile.label}</p>
            <p className="text-xl md:text-2xl font-extrabold text-[#14301a] dark:text-[#d7f36f] mt-1">{tile.value}</p>
            <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9] mt-0.5">{tile.hint}</p>
          </div>
        ))}
      </div>

      <div className="card-brand p-4 md:p-5 space-y-3">
        <h2 className="text-base font-extrabold text-[#14301a] dark:text-[#f2f7f0]">Impacto de cada entrega</h2>
        {summary.items.length === 0 ? (
          <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9]">
            Aquí verás el impacto de cada entrega cuando el punto la reciba o el recolector la recoja.
          </p>
        ) : (
          <ul className="divide-y divide-[#e2e8d8] dark:divide-[#244029]">
            {summary.items.map((item) => (
              <li key={item.code}>
                <button type="button" onClick={() => onOpenDelivery(item.code)} className="w-full text-left py-3 flex gap-3 items-start hover:bg-[#f5fdcd]/50 dark:hover:bg-[#162b1a] rounded-xl px-1">
                  <span className="w-8 h-8 rounded-lg bg-[#e4f1c5] dark:bg-[#244029] text-[#14301a] dark:text-[#d7f36f] flex items-center justify-center shrink-0">
                    <WasteIcon waste={item.waste} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11px] font-bold text-[#3d5943] dark:text-[#b8ccb9]">
                      {item.code} · {dateFormat.format(new Date(item.confirmedAt))}
                      {item.demo && " · ejemplo"}
                    </span>
                    <span className="block text-xs text-[#14301a] dark:text-[#f2f7f0]">{deliveryMessage(item)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9]">{METHOD_NOTE}</p>
    </section>
  );
}

/* ---------------------------------------------------------------------------
 * Impact of one delivery (tracking detail)
 * ------------------------------------------------------------------------- */

export function DeliveryImpactNote({ delivery }: { delivery: Delivery }) {
  const impact = impactOf(delivery);
  const { narrative, loading } = useNarrative(
    impact ? { kind: "delivery", waste: impact.waste, amount: impact.amount, hazardous: impact.hazardous, barrio: impact.barrio } : null,
  );
  if (delivery.status === "cancelled") return null;
  if (!impact || !narrative) {
    return (
      <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9] flex items-center gap-1.5">
        <IconSprout className="w-4 h-4 shrink-0 text-[#265820] dark:text-[#87b92a]" />
        Cuando el punto reciba tus residuos (o el recolector los recoja) verás aquí su impacto.
      </p>
    );
  }
  return (
    <div className="rounded-2xl bg-[#f5fdcd] dark:bg-[#1a331f] border border-[#b6de44] dark:border-[#2f5737] p-3.5 space-y-1.5" aria-live="polite">
      <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#265820] dark:text-[#b6de44] flex items-center gap-1.5">
        <IconSprout className="w-4 h-4" /> Impacto de esta entrega
      </p>
      <p className={`text-sm font-bold text-[#14301a] dark:text-[#f2f7f0] ${loading ? "opacity-70" : ""}`}>{narrative.message}</p>
      <NarrativeSource narrative={narrative} loading={loading} />
      {delivery.demo && <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9]">Entrega de ejemplo: el impacto es ilustrativo.</p>}
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Icons
 * ------------------------------------------------------------------------- */

function WasteIcon({ waste }: { waste: WasteKey }) {
  return <span className="contents" dangerouslySetInnerHTML={{ __html: WASTE_META[waste].svg.replace("w-3.5 h-3.5", "w-4 h-4") }} />;
}
