"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowLeft, Ban, Pencil, Route } from "lucide-react";
import { getServices } from "@/features/app-services";
import { canTransition, isOpen } from "@/features/lots/lot-status";
import type { LotHistory } from "@/features/tracking/tracking.service";
import { useAsyncData } from "@/hooks/use-async-data";
import { useI18n } from "@/lib/i18n/client";
import { formatCalendarDate, formatDateTime, formatKg } from "@/lib/i18n/format";
import { ErrorBanner, ErrorState, LoadingState } from "@/components/ui/async-state";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { controlClasses } from "@/components/ui/field";
import type { Assignment } from "@/types";
import { DemoBadge, LotStatusBadge } from "./lot-badges";

/** The assignment that best represents the lot's outcome: the confirmed one, else the open proposal. */
function currentAssignment(assignments: Assignment[]): Assignment | undefined {
  const by = (statuses: Assignment["status"][]) =>
    assignments.filter((a) => statuses.includes(a.status)).at(-1);
  return by(["processed", "received", "confirmed"]) ?? by(["proposed"]);
}

export function LotDetail({ lotId }: { lotId: string }) {
  const { locale, t } = useI18n();
  const { state, reload } = useAsyncData(() => getServices().tracking.getLotHistory(lotId), [lotId]);

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState error={state.error} onRetry={reload} />;

  const { lot, events, assignments } = state.data;
  const d = t.lots.detail;
  const current = currentAssignment(assignments);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href={`/${locale}/lots`}
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {t.nav.lots}
        </Link>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {t.domain.category[lot.category]} · {formatKg(locale, lot.quantity)}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <LotStatusBadge status={lot.status} />
              <span className="text-xs text-muted">{t.domain.lotType[lot.type]}</span>
              {lot.source === "demo" && <DemoBadge />}
            </div>
          </div>
          {isOpen(lot.status) && (
            <div className="flex flex-wrap gap-2">
              <LinkButton href={`/${locale}/lots/${lot.id}/edit`} variant="secondary">
                <Pencil className="size-4" aria-hidden />
                {t.common.edit}
              </LinkButton>
              <LinkButton href={`/${locale}/allocation/${lot.id}`}>
                <Route className="size-4" aria-hidden />
                {t.lots.detail.allocate}
              </LinkButton>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title={d.data} />
            <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2">
              <Item label={t.lots.form.condition}>{t.domain.condition[lot.condition]}</Item>
              <Item label={t.lots.form.separation}>{t.domain.separation[lot.separation]}</Item>
              <Item label={d.expiry}>
                {lot.expiryDate
                  ? `${formatCalendarDate(locale, lot.expiryDate)} · ${t.domain.expiryDateType[lot.expiryDateType]}`
                  : d.noExpiry}
              </Item>
              <Item label={d.contamination}>{lot.reportedContamination ? t.common.yes : t.common.no}</Item>
              <Item label={d.humanInspection}>{t.domain.humanInspection[lot.humanInspection]}</Item>
              <Item label={d.source}>{t.domain.source[lot.source]}</Item>
              <Item label={d.location}>
                {t.domain.zone[lot.location.zone]} · {lot.location.address}
              </Item>
              <Item label={d.createdAt}>{formatDateTime(locale, lot.createdAt)}</Item>
              <Item label={t.lots.form.description} wide>
                {lot.description || <span className="text-muted">{d.noDescription}</span>}
              </Item>
            </dl>
          </Card>

          <HistoryCard events={events} />
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title={d.quantities} hint={d.quantitiesHint} />
            <dl className="flex flex-col divide-y divide-border px-5">
              {(
                [
                  [d.registered, lot.quantity],
                  [d.recommended, current?.recommendedQuantityKg],
                  [d.assigned, current?.assignedQuantityKg],
                  [d.received, current?.receivedQuantityKg],
                  [d.processed, current?.processedQuantityKg],
                ] as const
              ).map(([label, kg]) => (
                <div key={label} className="flex items-center justify-between py-3 text-sm">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-medium tabular-nums">{formatKg(locale, kg)}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {canTransition(lot.status, "cancelled") && <CancelLot lotId={lot.id} onCancelled={reload} />}
        </div>
      </div>
    </div>
  );
}

function Item({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm">{children}</dd>
    </div>
  );
}

function HistoryCard({ events }: { events: LotHistory["events"] }) {
  const { locale, t } = useI18n();
  return (
    <Card>
      <CardHeader title={t.lots.detail.history} />
      <ol className="flex flex-col gap-4 p-5">
        {events.toReversed().map((event) => (
          <li key={event.id} className="flex gap-3">
            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" aria-hidden />
            <div className="min-w-0">
              <p className="text-sm font-medium">{t.eventAction[event.action]}</p>
              <p className="text-xs text-muted">
                {formatDateTime(locale, event.createdAt)}
                {event.previousStatus !== event.newStatus &&
                  ` · ${event.previousStatus ? `${t.domain.lotStatus[event.previousStatus]} → ` : ""}${t.domain.lotStatus[event.newStatus]}`}
              </p>
              {event.note && <p className="mt-1 text-sm break-words">{event.note}</p>}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function CancelLot({ lotId, onCancelled }: { lotId: string; onCancelled: () => void }) {
  const { t } = useI18n();
  const d = t.lots.detail;
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  if (!open) {
    return (
      <Button variant="ghost" onClick={() => setOpen(true)} className="self-start">
        <Ban className="size-4" aria-hidden />
        {d.cancelLot}
      </Button>
    );
  }

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await getServices().lots.cancelLot(lotId, reason);
      onCancelled();
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }

  return (
    <Card className="border-accent/50">
      <div className="flex flex-col gap-3 p-5">
        <h2 className="text-sm font-semibold">{d.cancelTitle}</h2>
        <p className="text-xs text-muted">{d.cancelHint}</p>
        <label htmlFor="cancel-reason" className="text-sm font-medium">
          {d.cancelReason}
        </label>
        <textarea
          id="cancel-reason"
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className={controlClasses()}
        />
        {error !== null && <ErrorBanner error={error} />}
        <div className="flex flex-wrap gap-2">
          <Button variant="danger" onClick={confirm} disabled={busy}>
            {d.confirmCancel}
          </Button>
          <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
            {d.keep}
          </Button>
        </div>
      </div>
    </Card>
  );
}
