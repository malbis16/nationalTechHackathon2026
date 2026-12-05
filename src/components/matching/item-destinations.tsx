"use client";

import { useState, type ReactNode } from "react";
import { ArrowLeft, CircleHelp, Info, Send, ShieldAlert } from "lucide-react";
import { getServices } from "@/features/app-services";
import type { CompatibilityLevel, Evaluation, MatchContext } from "@/features/matching/evaluate";
import { isHazardous, WASTE_CATALOG } from "@/features/waste/catalog";
import { useAsyncData } from "@/hooks/use-async-data";
import { useI18n } from "@/lib/i18n/client";
import { plural } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";
import { ErrorState, LoadingState } from "@/components/ui/async-state";
import { LinkButton } from "@/components/ui/button";
import { controlClasses } from "@/components/ui/field";
import { CATEGORY_ICONS, quantityLabel } from "@/components/waste/waste-labels";
import { DELIVERY_MODES, NEIGHBORHOODS, type Neighborhood, type WasteItem } from "@/types";
import { DestinationResult } from "./destination-result";

/** "Where can I hand it over?" for one registered item. */
export function ItemDestinations({ itemId }: { itemId: string }) {
  const { locale, t } = useI18n();
  const { state, reload } = useAsyncData(() => getServices().waste.getWasteItem(itemId), [itemId]);
  return (
    <div className="flex flex-col gap-5">
      <LinkButton variant="ghost" size="sm" href={`/${locale}/waste`} className="self-start">
        <ArrowLeft className="size-3.5" aria-hidden />
        {t.waste.backToList}
      </LinkButton>
      {state.status === "loading" ? (
        <LoadingState />
      ) : state.status === "error" ? (
        <ErrorState error={state.error} onRetry={reload} />
      ) : (
        <Finder key={state.data.id} item={state.data} />
      )}
    </div>
  );
}

function Finder({ item }: { item: WasteItem }) {
  const { locale, t } = useI18n();
  const m = t.matching;
  // Starts from what the citizen said; changing it here only explores alternatives.
  const [context, setContext] = useState<MatchContext>({ mode: item.preferredMode, neighborhood: item.neighborhood });
  const { state, reload } = useAsyncData(
    () => getServices().matching.findDestinations([item.id], context),
    [item.id, context.mode, context.neighborhood],
  );
  const Icon = CATEGORY_ICONS[item.category];
  const needsGuidance = WASTE_CATALOG[item.subtype].needsGuidance;

  return (
    <>
      <section className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="font-semibold">{item.name}</p>
          <p className="text-xs text-muted">
            {t.domain.subtype[item.subtype]} · {quantityLabel(locale, t, item.quantity, item.unit)} ·{" "}
            {t.waste.form.condition}: {t.domain.condition[item.condition]}
          </p>
        </div>
      </section>

      {needsGuidance ? (
        <Notice icon={CircleHelp} tone="info">
          {m.guidance}
        </Notice>
      ) : (
        <>
          {isHazardous(item) && (
            <Notice icon={ShieldAlert} tone="warning">
              {m.hazardous}
            </Notice>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">{m.mode}</legend>
              <div className="grid grid-cols-2 gap-2">
                {DELIVERY_MODES.map((mode) => (
                  <label
                    key={mode}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm has-focus-visible:outline-2 has-focus-visible:outline-brand-600",
                      context.mode === mode ? "border-brand-600 bg-brand-50 font-medium" : "border-border bg-surface",
                    )}
                  >
                    <input
                      type="radio"
                      name="mode"
                      value={mode}
                      checked={context.mode === mode}
                      onChange={() => setContext((c) => ({ ...c, mode }))}
                      className="accent-brand-600"
                    />
                    {t.domain.deliveryMode[mode]}
                  </label>
                ))}
              </div>
            </fieldset>
            {/* Only pickups depend on where the waste is: drop-off points show their own location. */}
            {context.mode === "pickup" && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="match-neighborhood" className="text-sm font-medium">
                {m.neighborhood}
              </label>
              <select
                id="match-neighborhood"
                value={context.neighborhood}
                onChange={(e) => setContext((c) => ({ ...c, neighborhood: e.target.value as Neighborhood }))}
                className={controlClasses()}
              >
                {NEIGHBORHOODS.map((n) => (
                  <option key={n} value={n}>
                    {t.domain.neighborhood[n]}
                  </option>
                ))}
              </select>
            </div>
            )}
          </div>

          <Notice icon={Info} tone="neutral">
            {m.disclaimer}
          </Notice>

          {state.status === "loading" ? (
            <LoadingState />
          ) : state.status === "error" ? (
            <ErrorState error={state.error} onRetry={reload} />
          ) : (
            <Results evaluations={state.data} item={item} context={context} />
          )}
        </>
      )}
    </>
  );
}

function Results({ evaluations, item, context }: { evaluations: Evaluation[]; item: WasteItem; context: MatchContext }) {
  const { locale, t } = useI18n();
  const m = t.matching;
  // Only an available item can go into a new request.
  const requestLink = (operatorId: string) =>
    item.status === "available" ? (
      <LinkButton
        size="sm"
        href={`/${locale}/requests/new?${new URLSearchParams({
          items: item.id,
          mode: context.mode,
          neighborhood: context.neighborhood,
          operator: operatorId,
        })}`}
      >
        <Send className="size-3.5" aria-hidden />
        {t.requests.requestHere}
      </LinkButton>
    ) : undefined;
  const by = (level: CompatibilityLevel) => evaluations.filter((e) => e.level === level);
  const compatible = by("compatible");
  const pending = by("needs_confirmation");
  const incompatible = by("not_compatible");

  return (
    <div aria-live="polite" className="flex flex-col gap-6">
      {compatible.length + pending.length === 0 && <p className="text-sm font-medium">{m.noneAtAll}</p>}
      {compatible.length > 0 && <Section level="compatible" evaluations={compatible} action={requestLink} />}
      {compatible.length === 0 && pending.length > 0 && <p className="text-sm">{m.noneCompatible}</p>}
      {pending.length > 0 && <Section level="needs_confirmation" evaluations={pending} action={requestLink} />}
      {incompatible.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer text-sm font-medium text-brand-700 hover:underline">
            {plural(locale, m.showIncompatible, incompatible.length)}
          </summary>
          <div className="mt-3">
            <Section level="not_compatible" evaluations={incompatible} />
          </div>
        </details>
      )}
      <p className="text-[11px] text-muted">{m.rulesNote}</p>
    </div>
  );
}

function Section({
  level,
  evaluations,
  action,
}: {
  level: CompatibilityLevel;
  evaluations: Evaluation[];
  action?: (operatorId: string) => ReactNode;
}) {
  const { t } = useI18n();
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-sm font-semibold">{t.matching.section[level]}</h2>
        <p className="text-xs text-muted">{t.matching.sectionHint[level]}</p>
      </div>
      {evaluations.map((evaluation) => (
        <DestinationResult
          key={evaluation.operator.id}
          evaluation={evaluation}
          action={action?.(evaluation.operator.id)}
        />
      ))}
    </section>
  );
}

function Notice({
  icon: Icon,
  tone,
  children,
}: {
  icon: typeof Info;
  tone: "info" | "warning" | "neutral";
  children: string;
}) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 rounded-lg px-4 py-3 text-sm",
        tone === "warning" && "border-l-2 border-accent bg-accent-soft",
        tone === "info" && "border-l-2 border-brand-500 bg-brand-50",
        tone === "neutral" && "bg-canvas text-xs",
      )}
    >
      <Icon
        className={cn("mt-0.5 size-4 shrink-0", tone === "warning" ? "text-accent" : "text-brand-700")}
        aria-hidden
      />
      {children}
    </p>
  );
}
