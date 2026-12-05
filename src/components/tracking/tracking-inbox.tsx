"use client";

import Link from "next/link";
import { ChevronRight, PackageCheck } from "lucide-react";
import { getServices } from "@/features/app-services";
import { TRACKING_STAGES, type TrackingEntry, type TrackingStage } from "@/features/tracking/tracking.service";
import { useAsyncData } from "@/hooks/use-async-data";
import { useI18n } from "@/lib/i18n/client";
import { formatDateTime, formatKg, interpolate } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";
import { ErrorState, LoadingState } from "@/components/ui/async-state";
import { EmptyState } from "@/components/ui/empty-state";
import { ShowSimulatedDataButton } from "@/components/ui/show-simulated-data-button";
import { DemoBadge, LotStatusBadge } from "@/components/lots/lot-badges";

export function TrackingInbox() {
  const { t } = useI18n();
  const tr = t.tracking;
  const { state, reload } = useAsyncData(() => getServices().tracking.listTracking(), []);

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState error={state.error} onRetry={reload} />;

  const entries = state.data;
  if (entries.length === 0) {
    return <EmptyState icon={PackageCheck} message={tr.inbox.empty} actions={<ShowSimulatedDataButton />} />;
  }
  const byStage = (stage: TrackingStage) => entries.filter((entry) => entry.stage === stage);

  return (
    <div className="flex flex-col gap-6">
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {TRACKING_STAGES.map((stage) => (
          <li key={stage}>
            <a
              href={`#stage-${stage}`}
              className="flex h-full flex-col gap-1 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-brand-500"
            >
              <span className="text-2xl font-semibold tabular-nums">{byStage(stage).length}</span>
              <span className="text-xs text-muted">{tr.inbox.stages[stage]}</span>
            </a>
          </li>
        ))}
      </ul>

      {TRACKING_STAGES.map((stage) => {
        const list = byStage(stage);
        if (list.length === 0) return null;
        return (
          <section key={stage} id={`stage-${stage}`} aria-labelledby={`stage-${stage}-title`} className="scroll-mt-20">
            <h2 id={`stage-${stage}-title`} className="text-sm font-semibold">
              {tr.inbox.stages[stage]} <span className="font-normal text-muted">({list.length})</span>
            </h2>
            <p className="mb-2 text-xs text-muted">{tr.inbox.hints[stage]}</p>
            <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
              {list.map((entry) => (
                <li key={entry.lot.id}>
                  <TrackingRow entry={entry} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** Share of the assigned quantity that was actually recovered, e.g. "83 %". */
export function recoveryRate(locale: string, entry: Pick<TrackingEntry, "assignment">): string | null {
  const { assignedQuantityKg, processedQuantityKg } = entry.assignment;
  if (!assignedQuantityKg || processedQuantityKg === null) return null;
  return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(
    processedQuantityKg / assignedQuantityKg,
  );
}

function TrackingRow({ entry }: { entry: TrackingEntry }) {
  const { locale, t } = useI18n();
  const tr = t.tracking;
  const { lot, assignment, stage } = entry;

  let detail: string;
  if (stage === "to_receive") {
    detail = assignment.confirmedAt
      ? interpolate(tr.inbox.assignedOn, { date: formatDateTime(locale, assignment.confirmedAt) })
      : formatKg(locale, assignment.assignedQuantityKg);
  } else if (stage === "to_process") {
    detail = `${tr.flow.received}: ${formatKg(locale, assignment.receivedQuantityKg)} / ${formatKg(locale, assignment.assignedQuantityKg)}`;
  } else if (stage === "processed") {
    detail = interpolate(tr.inbox.recovered, { pct: recoveryRate(locale, entry) ?? "—" });
  } else {
    detail = assignment.rejectionReason ?? "";
  }

  return (
    <Link
      href={`/${locale}/tracking/${lot.id}`}
      className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-canvas/60"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium">{t.domain.category[lot.category]}</span>
          <span className="font-semibold tabular-nums">{formatKg(locale, assignment.assignedQuantityKg)}</span>
          {lot.source === "demo" && <DemoBadge />}
        </div>
        <p className="mt-1 text-xs text-muted">
          {entry.operatorName} · {t.domain.zone[lot.location.zone]}
        </p>
        {detail && (
          <p className={cn("mt-0.5 text-xs", stage === "returned" ? "text-ink" : "text-muted")}>{detail}</p>
        )}
      </div>
      <LotStatusBadge status={lot.status} />
      <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
    </Link>
  );
}
