"use client";

/**
 * The little impact messages the assistant shows along the way: when it identifies a waste,
 * when a delivery is registered and once the waste is handed over. Figures come from
 * impact.ts; the AI only words them.
 */

import { useEffect, useState, useSyncExternalStore } from "react";
import type { WasteKey } from "./data";
import { impactOf, parseAmount } from "./impact";
import { templateNarrative, type Narrative, type NarrativeRequest } from "./impact-narrative";
import type { Delivery } from "./tracking";
import { useLang } from "./lang-context";

/* ---------------------------------------------------------------------------
 * AI messages, cached on this device so each one is asked for once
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
    const raw = localStorage.getItem(NARRATIVE_CACHE_KEY);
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
function useNarrative(request: NarrativeRequest): { narrative: Narrative; loading: boolean } {
  const key = JSON.stringify(request);
  /** The last request the server answered (with the AI or the template). */
  const [answered, setAnswered] = useState<string | null>(null);
  // The server render and hydration never read the device cache (-1), so they always match.
  const hydrated = useSyncExternalStore(subscribe, () => cacheVersion, () => -1) >= 0;

  useEffect(() => {
    if (cache().get(key)) return;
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

  const cached = hydrated ? cache().get(key) : undefined;
  return { narrative: cached ?? templateNarrative(request), loading: !cached && answered !== key };
}

/* ---------------------------------------------------------------------------
 * Bubble
 * ------------------------------------------------------------------------- */

const IconSpark = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z" />
    <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
  </svg>
);

/** A message from the assistant: what this waste avoids in Santa Cruz. */
export function ImpactBubble({ request, title, note }: { request: NarrativeRequest; title: string; note?: string }) {
  const { tr, lang } = useLang();
  const { narrative, loading } = useNarrative({ ...request, lang });
  return (
    <div className="flex items-start gap-2.5 text-left" aria-live="polite">
      <span className="w-8 h-8 rounded-full bg-[#265820] text-[#d7f36f] flex items-center justify-center shrink-0" aria-hidden>
        <IconSpark className="w-4 h-4" />
      </span>
      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-[#f5fdcd] dark:bg-[#1a331f] border border-[#b6de44] dark:border-[#2f5737] px-3.5 py-3 space-y-1">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#265820] dark:text-[#b6de44]">{title}</p>
        <p className={`text-sm font-semibold text-[#14301a] dark:text-[#f2f7f0] leading-snug transition-opacity ${loading ? "opacity-60" : ""}`}>
          {narrative.message}
        </p>
        <p className="text-[10px] font-semibold text-[#3d5943] dark:text-[#b8ccb9]">
          {loading
            ? tr("El asistente está redactando...")
            : narrative.source === "gemini"
              ? tr("Redactado con IA (Gemini) · cifras referenciales")
              : tr("Cifras referenciales")}
          {note && ` · ${note}`}
        </p>
      </div>
    </div>
  );
}

/** Impact request for a waste the citizen describes or registers (before delivering it). */
export function upcomingImpact(waste: WasteKey, quantity: string, hazardous: boolean, barrio: string): NarrativeRequest {
  return { waste, amount: parseAmount(waste, quantity), hazardous, barrio, moment: "antes" };
}

/** In the tracking detail: what this delivery avoided, once the waste was handed over. */
export function DeliveryImpactBubble({ delivery }: { delivery: Delivery }) {
  const { tr } = useLang();
  const impact = impactOf(delivery);
  if (delivery.status === "cancelled" || !impact) return null;
  return (
    <ImpactBubble
      title={tr("Lo que lograste con esta entrega")}
      note={delivery.demo ? tr("entrega de ejemplo") : undefined}
      request={{ waste: impact.waste, amount: impact.amount, hazardous: impact.hazardous, barrio: impact.barrio, moment: "despues" }}
    />
  );
}
