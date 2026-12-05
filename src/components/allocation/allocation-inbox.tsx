"use client";

import Link from "next/link";
import { ChevronRight, Inbox, MapPin, ShieldAlert } from "lucide-react";
import { getServices } from "@/features/app-services";
import { useAsyncData } from "@/hooks/use-async-data";
import { useI18n } from "@/lib/i18n/client";
import { formatKg, interpolate } from "@/lib/i18n/format";
import { ErrorState, LoadingState } from "@/components/ui/async-state";
import { EmptyState } from "@/components/ui/empty-state";
import { ShowSimulatedDataButton } from "@/components/ui/show-simulated-data-button";
import { DemoBadge, LotStatusBadge } from "@/components/lots/lot-badges";
import type { Lot, LotStatus } from "@/types";

/** Open statuses, in the order a person should work through them. */
const GROUPS = [
  "pending_review",
  "proposed",
  "evaluated",
  "draft",
  "rejected",
] as const satisfies readonly LotStatus[];

export function AllocationInbox() {
  const { locale, t } = useI18n();
  const a = t.allocation;
  const { state, reload } = useAsyncData(
    () => getServices().lots.listLots(),
    [],
  );

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error")
    return <ErrorState error={state.error} onRetry={reload} />;

  const open = state.data.filter((lot) =>
    (GROUPS as readonly LotStatus[]).includes(lot.status),
  );
  if (open.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        message={a.inbox.empty}
        actions={<ShowSimulatedDataButton />}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-xs text-muted">
        {interpolate(a.inbox.count, { count: open.length })}
      </p>
      {GROUPS.map((status) => {
        const lots = open.filter((lot) => lot.status === status);
        if (lots.length === 0) return null;
        return (
          <section key={status} aria-labelledby={`group-${status}`}>
            <h2 id={`group-${status}`} className="mb-2 text-sm font-semibold">
              {a.inbox.groups[status]}{" "}
              <span className="font-normal text-muted">({lots.length})</span>
            </h2>
            <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
              {lots.map((lot) => (
                <li key={lot.id}>
                  <InboxRow
                    lot={lot}
                    href={`/${locale}/allocation/${lot.id}`}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function InboxRow({ lot, href }: { lot: Lot; href: string }) {
  const { locale, t } = useI18n();
  const inspectionPending =
    lot.type === "food_surplus" && lot.humanInspection === "pending";
  return (
    <Link
      href={href}
      className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-canvas/60"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{t.domain.category[lot.category]}</span>
          <span className="font-semibold tabular-nums">
            {formatKg(locale, lot.quantity)}
          </span>
          {lot.source === "demo" && <DemoBadge />}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span>{t.domain.lotType[lot.type]}</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3" aria-hidden />
            {t.domain.zone[lot.location.zone]}
          </span>
          {inspectionPending && (
            <span className="inline-flex items-center gap-1 text-ink">
              <ShieldAlert className="size-3 text-accent" aria-hidden />
              {t.allocation.inbox.inspectionPending}
            </span>
          )}
        </div>
      </div>
      <LotStatusBadge status={lot.status} />
      <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
    </Link>
  );
}
