"use client";

import { Check, CircleHelp, PackageOpen, Plus, ShieldAlert } from "lucide-react";
import { getServices } from "@/features/app-services";
import { attentionCounts, totalsByCategory } from "@/features/waste/summary";
import { useActionRunner } from "@/hooks/use-action-runner";
import { useAsyncData } from "@/hooks/use-async-data";
import { useCurrentUser } from "@/hooks/use-workspace";
import { useI18n } from "@/lib/i18n/client";
import { plural } from "@/lib/i18n/format";
import { clearFlash, useFlash } from "@/lib/flash";
import { ErrorState, LoadingState } from "@/components/ui/async-state";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ShowSimulatedDataButton } from "@/components/ui/show-simulated-data-button";
import { WasteItemCard } from "./waste-item-card";
import { CATEGORY_ICONS, quantityLabel } from "./waste-labels";

/** The acting household's waste: totals, safety warnings and each registered item. */
export function WasteView() {
  const { locale, t } = useI18n();
  const w = t.waste;
  const { userId } = useCurrentUser();
  const { state, reload } = useAsyncData(async () => {
    if (!userId) return null;
    const services = getServices();
    const [users, items, requests] = await Promise.all([
      services.users.listUsers(),
      services.waste.listWasteItems(userId),
      services.requests.listRequests(userId),
    ]);
    // Each reserved or delivered item points to the request that holds it.
    const requestOf = new Map<string, string>();
    for (const request of requests.toReversed()) {
      if (request.status === "cancelled" || request.status === "rejected") continue;
      for (const itemId of request.wasteItemIds) requestOf.set(itemId, request.id);
    }
    return { household: users.find((user) => user.id === userId), items, requestOf };
  }, [userId]);
  const { busy, run, feedback } = useActionRunner(reload);
  const flash = useFlash();

  if (state.status === "loading" || (state.status === "ready" && !state.data)) return <LoadingState />;
  if (state.status === "error") return <ErrorState error={state.error} onRetry={reload} />;
  const { household, items, requestOf } = state.data!;

  const registerButton = (
    <LinkButton href={`/${locale}/waste/new`}>
      <Plus className="size-4" aria-hidden />
      {w.register}
    </LinkButton>
  );

  if (items.length === 0) {
    return (
      <EmptyState
        icon={PackageOpen}
        message={w.empty}
        actions={
          <>
            {registerButton}
            <ShowSimulatedDataButton />
          </>
        }
      />
    );
  }

  const totals = totalsByCategory(items);
  const attention = attentionCounts(items);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {household && (
          <p className="text-sm">
            <span className="text-muted">{w.household}: </span>
            <span className="font-medium">{household.name}</span>
            <span className="text-muted"> · {t.domain.neighborhood[household.neighborhood]}</span>
          </p>
        )}
        {registerButton}
      </div>

      {flash && (
        <p role="status" className="flex items-center gap-2 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-700">
          <Check className="size-4 shrink-0" aria-hidden />
          {flash}
        </p>
      )}
      {feedback}

      <section aria-label={w.summaryLabel} className="grid gap-3 sm:grid-cols-3">
        {totals.map(({ category, items: count, quantities }) => {
          const Icon = CATEGORY_ICONS[category];
          return (
            <div key={category} className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <Icon className="size-4.5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium">{t.domain.category[category]}</p>
                <p className="text-xs text-muted">
                  {plural(locale, w.count, count)} ·{" "}
                  {quantities.map((q) => quantityLabel(locale, t, q.quantity, q.unit)).join(" · ")}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {attention.hazardous > 0 && (
        <p className="flex items-start gap-2 rounded-lg border-l-2 border-accent bg-accent-soft px-4 py-3 text-sm">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
          {plural(locale, w.hazardousNotice, attention.hazardous)}
        </p>
      )}
      {attention.needsGuidance > 0 && (
        <p className="flex items-start gap-2 rounded-lg border-l-2 border-brand-500 bg-brand-50 px-4 py-3 text-sm">
          <CircleHelp className="mt-0.5 size-4 shrink-0 text-brand-700" aria-hidden />
          {plural(locale, w.guidanceNotice, attention.needsGuidance)}
        </p>
      )}

      <section aria-label={w.listLabel} className="flex flex-col gap-3">
        <p className="text-xs text-muted">{plural(locale, w.count, items.length)}</p>
        {items.map((item) => (
          <WasteItemCard
            key={item.id}
            item={item}
            requestId={requestOf.get(item.id)}
            busy={busy === item.id}
            onDelete={() => {
              clearFlash();
              run(item.id, () => getServices().waste.deleteWasteItem(item.id), w.deleted);
            }}
          />
        ))}
      </section>
    </div>
  );
}

