"use client";

/**
 * "Mi impacto": what the citizen's deliveries avoid in Santa Cruz, points and levels,
 * neighborhood challenges and badges. Figures come from impact.ts; the AI only words them.
 */

import { useEffect, useState } from "react";
import { WASTE_META, type WasteKey } from "./data";
import {
  METHOD_NOTE,
  ZONES,
  badgesOf,
  challengesFor,
  deliveryMessage,
  formatNumber,
  impactOf,
  levelOf,
  summarize,
  type Challenge,
  type ImpactSummary,
  type Zone,
} from "./impact";
import { templateNarrative, type Narrative, type NarrativeRequest } from "./impact-narrative";
import type { Delivery } from "./tracking";

/* ---------------------------------------------------------------------------
 * AI narrative, cached on this device so each message is asked for once
 * ------------------------------------------------------------------------- */

const NARRATIVE_CACHE_KEY = "ponte_pilas_scz_impact_text_v1";
const MAX_CACHED = 60;
let memoryCache: Map<string, Narrative> | null = null;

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
}

/** The template right away; the AI text replaces it when (and if) it arrives. */
function useNarrative(request: NarrativeRequest | null): { narrative: Narrative | null; loading: boolean } {
  const key = request ? JSON.stringify(request) : null;
  /** The last request the server answered (with the AI or the template). */
  const [answered, setAnswered] = useState<string | null>(null);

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
  const cached = cache().get(key);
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

const IconSprout = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 20h10" />
    <path d="M12 20v-8" />
    <path d="M12 12C12 8 9 5 4 5c0 4 3 7 8 7Z" />
    <path d="M12 12c0-3 2.5-6 7-6 0 3.5-2.5 6-7 6Z" />
  </svg>
);
export { IconSprout };

const IconTrophy = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
    <path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />
  </svg>
);

function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-2.5 rounded-full bg-[#e4f1c5] dark:bg-[#244029] overflow-hidden">
      <div className="h-full rounded-full bg-[#265820] dark:bg-[#b6de44] transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

const unitLabel = (c: Challenge) => (c.waste === "aceite" ? "L" : "");

function ChallengeProgress({ challenge: c }: { challenge: Challenge }) {
  return (
    <div className="space-y-1.5">
      <ProgressBar value={c.progress / c.target} label={`Progreso del reto ${c.title}`} />
      <p className="text-[11px] font-bold text-[#3d5943] dark:text-[#b8ccb9]">
        {formatNumber(c.progress)}
        {unitLabel(c)} de {formatNumber(c.target)}
        {unitLabel(c)} {c.done ? "· ¡Reto cumplido!" : `· te faltan ${formatNumber(c.target - c.progress)}${unitLabel(c)}`}
      </p>
    </div>
  );
}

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

function summaryRequest(summary: ImpactSummary, zone: Zone, challenge?: Challenge): NarrativeRequest {
  return {
    kind: "summary",
    deliveries: summary.deliveries,
    oilLiters: summary.oilLiters,
    pilas: summary.pilas,
    electronicos: summary.electronicos,
    focos: summary.focos,
    hazardousReported: summary.hazardousReported,
    zone,
    challenge: challenge && !challenge.done ? { title: challenge.title, remaining: challenge.target - challenge.progress, task: challenge.task } : undefined,
  };
}

/** Everything the home card and the section need, from the deliveries. */
export function useImpact(deliveries: Delivery[], zone: Zone, now: Date) {
  const summary = summarize(deliveries);
  const challenges = challengesFor(zone, summary.items, now);
  return {
    summary,
    challenges,
    level: levelOf(summary.points),
    badges: badgesOf(summary, challenges),
    /** The challenge to show first: the first one still open. */
    activeChallenge: challenges.find((c) => !c.done) ?? challenges[0],
  };
}

/* ---------------------------------------------------------------------------
 * Home card
 * ------------------------------------------------------------------------- */

export function ImpactHomeCard({ deliveries, zone, now, onOpen }: { deliveries: Delivery[]; zone: Zone; now: Date; onOpen: () => void }) {
  const { summary, level, activeChallenge } = useImpact(deliveries, zone, now);
  const headline =
    summary.waterLiters > 0
      ? { value: `${formatNumber(summary.waterLiters)} L`, label: "de agua que pudiste proteger" }
      : { value: formatNumber(summary.deliveries), label: summary.deliveries === 1 ? "entrega confirmada" : "entregas confirmadas" };

  return (
    <section aria-labelledby="impact-home-title" className="card-brand p-4 md:p-5 grid gap-4 md:grid-cols-2 md:items-center">
      <div className="space-y-2">
        <p id="impact-home-title" className="text-[11px] font-extrabold uppercase tracking-wider text-[#265820] dark:text-[#87b92a] flex items-center gap-1.5">
          <IconSprout className="w-4 h-4" /> Tu impacto
        </p>
        <p className="flex items-baseline gap-2 flex-wrap">
          <span className="text-3xl md:text-4xl font-extrabold text-[#14301a] dark:text-[#d7f36f]">{headline.value}</span>
          <span className="text-sm font-bold text-[#3d5943] dark:text-[#b8ccb9]">{headline.label}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
          <span className="px-2.5 py-1 rounded-full bg-[#d7f36f] text-[#14301a]">Nivel {level.name}</span>
          <span className="px-2.5 py-1 rounded-full bg-[#e4f1c5] dark:bg-[#244029] text-[#14301a] dark:text-[#f2f7f0]">{formatNumber(summary.points)} puntos</span>
          {summary.pilas > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-[#e4f1c5] dark:bg-[#244029] text-[#14301a] dark:text-[#f2f7f0]">{formatNumber(summary.pilas)} {summary.pilas === 1 ? "pila" : "pilas"}</span>
          )}
        </div>
        <DemoNotice count={summary.demoDeliveries} />
      </div>

      {activeChallenge && (
        <div className="rounded-2xl bg-[#f5fdcd] dark:bg-[#1a331f] border border-[#b6de44]/70 dark:border-[#2f5737] p-3.5 space-y-2.5">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#265820] dark:text-[#b6de44] flex items-center gap-1.5">
            <IconTrophy className="w-4 h-4" /> Reto de {zone === "Otro barrio" ? "tu barrio" : zone}
          </p>
          <p className="text-sm font-extrabold text-[#14301a] dark:text-[#f2f7f0] leading-snug">
            {activeChallenge.title}: {activeChallenge.goal}
          </p>
          <ChallengeProgress challenge={activeChallenge} />
          <button
            type="button"
            onClick={onOpen}
            className="w-full min-h-[44px] rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-extrabold text-xs"
          >
            Ver mi impacto y retos
          </button>
        </div>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------------------
 * Section
 * ------------------------------------------------------------------------- */

const dateFormat = new Intl.DateTimeFormat("es-BO", { day: "numeric", month: "short" });

export function ImpactView({
  deliveries,
  zone,
  now,
  onZoneChange,
  onOpenDelivery,
  onNewDelivery,
  onRemoveExamples,
}: {
  deliveries: Delivery[];
  zone: Zone;
  /** Today, read in the browser: the challenges are monthly. */
  now: Date;
  onZoneChange: (zone: Zone) => void;
  onOpenDelivery: (code: string) => void;
  onNewDelivery: () => void;
  onRemoveExamples: () => void;
}) {
  const { summary, challenges, level, badges, activeChallenge } = useImpact(deliveries, zone, now);
  const { narrative, loading } = useNarrative(summaryRequest(summary, zone, activeChallenge));
  const earned = badges.filter((b) => b.earned).length;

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
          <p className="text-xs md:text-sm text-[#3d5943] dark:text-[#b8ccb9] mt-0.5">Lo que tus entregas evitan en Santa Cruz, tus retos y tus insignias.</p>
        </div>
        <button
          type="button"
          onClick={onNewDelivery}
          className="min-h-[44px] px-3.5 rounded-xl bg-[#265820] dark:bg-[#87b92a] text-white dark:text-[#0f1f12] font-bold text-xs"
        >
          Registrar una entrega
        </button>
      </div>

      {/* Narrative */}
      {narrative && (
        <div className="rounded-2xl bg-[#265820] dark:bg-[#1a331f] text-white p-4 md:p-6 space-y-2" aria-live="polite">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#d7f36f]">Tu impacto en palabras</p>
          <p className={`text-base md:text-xl font-extrabold leading-snug ${loading ? "opacity-70" : ""}`}>{narrative.message}</p>
          <NarrativeSource narrative={narrative} loading={loading} light />
        </div>
      )}
      <DemoNotice count={summary.demoDeliveries} onRemove={onRemoveExamples} />

      {/* Figures */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="card-brand p-3.5 md:p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#3d5943] dark:text-[#b8ccb9]">{tile.label}</p>
            <p className="text-xl md:text-2xl font-extrabold text-[#14301a] dark:text-[#d7f36f] mt-1">{tile.value}</p>
            <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9] mt-0.5">{tile.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-3 lg:items-start">
        {/* Challenges */}
        <div className="card-brand p-4 md:p-5 space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-extrabold text-[#14301a] dark:text-[#f2f7f0] flex items-center gap-2">
              <IconTrophy className="w-5 h-5 text-[#265820] dark:text-[#b6de44]" /> Retos de tu zona este mes
            </h2>
            <label className="flex items-center gap-2 text-xs font-bold text-[#3d5943] dark:text-[#b8ccb9]">
              Tu zona
              <select
                value={zone}
                onChange={(e) => onZoneChange(e.target.value as Zone)}
                className="min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-[#162b1a] border border-[#e2e8d8] dark:border-[#244029] text-xs font-bold text-[#14301a] dark:text-[#f2f7f0]"
              >
                {ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {challenges.map((c) => (
              <article
                key={c.id}
                className={`rounded-2xl p-3.5 space-y-2.5 border ${
                  c.done ? "bg-[#d7f36f]/40 border-[#87b92a] dark:bg-[#24462b] dark:border-[#87b92a]" : "bg-[#fafbf7] dark:bg-[#0f1f12] border-[#e2e8d8] dark:border-[#244029]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-lg bg-[#e4f1c5] dark:bg-[#244029] text-[#14301a] dark:text-[#d7f36f] flex items-center justify-center shrink-0">
                    <WasteIcon waste={c.waste} />
                  </span>
                  <h3 className="text-sm font-extrabold text-[#14301a] dark:text-[#f2f7f0] leading-snug">{c.title}</h3>
                </div>
                <p className="text-xs text-[#14301a] dark:text-[#e4f1c5]">
                  {c.goal.charAt(0).toUpperCase() + c.goal.slice(1)} y desbloquea la insignia <strong>{c.badge}</strong>.
                </p>
                <ChallengeProgress challenge={c} />
              </article>
            ))}
          </div>
          <p className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9]">
            Cuentan tus entregas confirmadas del mes. Si cumpliste un reto el mes pasado, la meta sube.
          </p>
        </div>

        {/* Level */}
        <div className="card-brand p-4 md:p-5 space-y-3">
          <h2 className="text-base font-extrabold text-[#14301a] dark:text-[#f2f7f0] flex items-center gap-2">
            <IconSprout className="w-5 h-5 text-[#265820] dark:text-[#b6de44]" /> Nivel {level.name}
          </h2>
          <p className="text-3xl font-extrabold text-[#14301a] dark:text-[#d7f36f]">
            {formatNumber(summary.points)} <span className="text-sm font-bold text-[#3d5943] dark:text-[#b8ccb9]">puntos</span>
          </p>
          <ProgressBar value={level.progress} label="Progreso al siguiente nivel" />
          <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9]">
            {level.next ? `Te faltan ${formatNumber(level.next.missing)} puntos para ${level.next.name}.` : "Llegaste al nivel más alto. ¡Gracias!"}
          </p>
          <ul className="text-[11px] text-[#3d5943] dark:text-[#b8ccb9] space-y-0.5 border-t border-[#e2e8d8] dark:border-[#244029] pt-2.5">
            <li>+10 por cada entrega confirmada</li>
            <li>+1 por unidad o +5 por litro (hasta +20)</li>
            <li>+10 por avisar que una batería estaba dañada</li>
          </ul>
        </div>
      </div>

      {/* Badges */}
      <div className="card-brand p-4 md:p-5 space-y-3">
        <h2 className="text-base font-extrabold text-[#14301a] dark:text-[#f2f7f0]">
          Insignias <span className="text-xs font-bold text-[#3d5943] dark:text-[#b8ccb9]">({earned} de {badges.length})</span>
        </h2>
        <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {badges.map((b) => (
            <li
              key={b.id}
              className={`rounded-2xl p-3 text-center space-y-1 border ${
                b.earned ? "bg-[#f5fdcd] dark:bg-[#1a331f] border-[#b6de44] dark:border-[#2f5737]" : "bg-[#fafbf7] dark:bg-[#0f1f12] border-dashed border-[#cbd5c0] dark:border-[#2d4d33] opacity-70"
              }`}
            >
              <span
                className={`mx-auto w-10 h-10 rounded-full flex items-center justify-center ${
                  b.earned ? "bg-[#265820] text-[#d7f36f] dark:bg-[#b6de44] dark:text-[#0f1f12]" : "bg-[#e2e8d8] dark:bg-[#244029] text-[#8a9a86]"
                }`}
                aria-hidden
              >
                {b.earned ? <IconTrophy className="w-5 h-5" /> : <IconLock />}
              </span>
              <p className="text-xs font-extrabold text-[#14301a] dark:text-[#f2f7f0] leading-tight">{b.name}</p>
              <p className="text-[10px] text-[#3d5943] dark:text-[#b8ccb9] leading-snug">{b.description}</p>
              <p className="sr-only">{b.earned ? "Desbloqueada" : "Bloqueada"}</p>
            </li>
          ))}
        </ul>
      </div>

      {/* Per-delivery history */}
      <div className="card-brand p-4 md:p-5 space-y-3">
        <h2 className="text-base font-extrabold text-[#14301a] dark:text-[#f2f7f0]">Impacto de cada entrega</h2>
        {summary.items.length === 0 ? (
          <p className="text-xs text-[#3d5943] dark:text-[#b8ccb9]">
            Aquí verás el impacto de cada entrega cuando el punto la reciba o el recolector la recoja.
          </p>
        ) : (
          <ul className="divide-y divide-[#e2e8d8] dark:divide-[#244029]">
            {summary.items.slice(0, 8).map((item) => (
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
                  <span className="text-xs font-extrabold text-[#265820] dark:text-[#b6de44] shrink-0">+{item.points}</span>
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
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#265820] dark:text-[#b6de44] flex items-center gap-1.5">
          <IconSprout className="w-4 h-4" /> Impacto de esta entrega
        </p>
        <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-[#d7f36f] text-[#14301a]">+{impact.points} puntos</span>
      </div>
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

function IconLock() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}
