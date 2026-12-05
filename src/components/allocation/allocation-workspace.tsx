"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, ExternalLink, RefreshCw } from "lucide-react";
import { getServices } from "@/features/app-services";
import { explainEvaluation } from "@/features/allocation/explanation";
import { isOpen } from "@/features/lots/lot-status";
import { useAsyncData } from "@/hooks/use-async-data";
import { useI18n } from "@/lib/i18n/client";
import {
  formatCalendarDate,
  formatDateTime,
  formatKg,
  interpolate,
} from "@/lib/i18n/format";
import {
  ErrorBanner,
  ErrorState,
  LoadingState,
} from "@/components/ui/async-state";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { controlClasses } from "@/components/ui/field";
import { DemoBadge, LotStatusBadge } from "@/components/lots/lot-badges";
import type { Assignment, Lot } from "@/types";
import {
  BlockedCard,
  DestinationCard,
  ExplanationCard,
  ReasonConfirm,
  RoutesCard,
} from "./allocation-parts";

async function load(lotId: string) {
  const services = getServices();
  const history = await services.tracking.getLotHistory(lotId);
  const [evaluation, operators] = await Promise.all([
    isOpen(history.lot.status)
      ? services.allocation.previewEvaluation(lotId)
      : Promise.resolve(null),
    services.operators.listOperators(),
  ]);
  return { ...history, evaluation, operators };
}

export function AllocationWorkspace({ lotId }: { lotId: string }) {
  const { locale, t } = useI18n();
  const a = t.allocation;
  const { state, reload } = useAsyncData(() => load(lotId), [lotId]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [reviewAck, setReviewAck] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  // Actions are triggered far down the page; bring their outcome into view.
  useEffect(() => {
    if (notice || error !== null)
      feedbackRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
  }, [notice, error]);

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error")
    return <ErrorState error={state.error} onRetry={reload} />;

  const { lot, evaluation, assignments, operators } = state.data;

  /** Runs a service action, shows its error (with reason codes) or reloads. */
  async function run(
    key: string,
    action: () => Promise<unknown>,
    success?: string,
  ) {
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      await action();
      if (success) setNotice(success);
      reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  const { allocation, lots } = getServices();
  const canConfirm =
    lot.status === "proposed" || lot.status === "pending_review";
  const needsReview = lot.status === "pending_review";

  return (
    <div className="flex flex-col gap-6">
      <Header lot={lot} />

      <div ref={feedbackRef} className="flex flex-col gap-3 empty:hidden">
        {notice && (
          <p
            role="status"
            className="flex items-center gap-2 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-700"
          >
            <Check className="size-4" aria-hidden />
            {notice}
          </p>
        )}
        {error !== null && <ErrorBanner error={error} />}
      </div>

      {!evaluation ? (
        <ClosedLot
          assignments={assignments}
          operatorName={(id) => operators.find((o) => o.id === id)?.name ?? id}
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted">
              {lot.status === "draft"
                ? a.previewNotice
                : interpolate(a.rulesVersion, {
                    version: evaluation.rulesVersion,
                    date: formatCalendarDate(locale, evaluation.evaluatedOn),
                  })}
            </p>
            <Button
              variant={lot.status === "draft" ? "primary" : "secondary"}
              disabled={busy !== null}
              onClick={() =>
                run(
                  "evaluate",
                  () => allocation.evaluateAndPropose(lot.id),
                  a.done.evaluate,
                )
              }
            >
              <RefreshCw className="size-4" aria-hidden />
              {busy === "evaluate"
                ? a.evaluating
                : lot.status === "draft"
                  ? a.evaluate
                  : a.reevaluate}
            </Button>
          </div>

          <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
            <div className="flex min-w-0 flex-col gap-6">
              <RoutesCard evaluation={evaluation} />

              <Card>
                <CardHeader
                  title={`${a.eligible.title} (${evaluation.eligible.length})`}
                  hint={a.eligible.hint}
                />
                <div className="flex flex-col gap-4 p-5">
                  {needsReview && evaluation.eligible.length > 0 && (
                    <div className="rounded-lg border-l-2 border-accent bg-accent-soft px-4 py-3">
                      <p className="text-sm font-medium">
                        {a.confirm.reviewTitle}
                      </p>
                      <label className="mt-2 flex items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={reviewAck}
                          onChange={(e) => setReviewAck(e.target.checked)}
                          className="mt-0.5 size-4 accent-brand-600"
                        />
                        {a.confirm.reviewAck}
                      </label>
                    </div>
                  )}
                  {!canConfirm && evaluation.eligible.length > 0 && (
                    <p className="text-xs text-muted">
                      {a.confirm.needsEvaluation}
                    </p>
                  )}
                  {evaluation.eligible.length === 0 ? (
                    <p className="text-sm text-muted">{a.eligible.none}</p>
                  ) : (
                    <ul className="flex flex-col gap-3">
                      {evaluation.eligible.map((destination) => (
                        <DestinationCard
                          key={destination.operatorId}
                          destination={destination}
                          recommended={
                            destination.operatorId ===
                            evaluation.recommendation?.operatorId
                          }
                          action={
                            canConfirm && (
                              <Button
                                className="self-start"
                                variant={
                                  destination.operatorId ===
                                  evaluation.recommendation?.operatorId
                                    ? "primary"
                                    : "secondary"
                                }
                                disabled={
                                  busy !== null || (needsReview && !reviewAck)
                                }
                                onClick={() =>
                                  run(
                                    `confirm-${destination.operatorId}`,
                                    () =>
                                      allocation.confirmAssignment(
                                        lot.id,
                                        destination.operatorId,
                                        {
                                          reviewAcknowledged: reviewAck,
                                        },
                                      ),
                                    a.confirm.done,
                                  )
                                }
                              >
                                {busy === `confirm-${destination.operatorId}`
                                  ? a.confirm.confirming
                                  : a.confirm.button}
                              </Button>
                            )
                          }
                        />
                      ))}
                    </ul>
                  )}
                  <p className="text-[11px] text-muted">{a.eligible.weights}</p>
                </div>
              </Card>

              <BlockedCard blocked={evaluation.blocked} />
            </div>

            <div className="flex flex-col gap-6">
              <ExplanationCard explanation={explainEvaluation(evaluation)} />
              {lot.type === "food_surplus" && (
                <InspectionCard
                  lot={lot}
                  busy={busy !== null}
                  onRecord={(result, note) =>
                    run(
                      `inspection-${result}`,
                      () => lots.recordInspection(lot.id, result, note),
                      a.done.inspection,
                    )
                  }
                />
              )}
              {canConfirm && (
                <ReasonConfirm
                  idPrefix="reject-proposal"
                  buttonLabel={a.reject.button}
                  title={a.reject.title}
                  reasonLabel={a.reject.reason}
                  confirmLabel={a.reject.confirm}
                  onConfirm={(reason) =>
                    run(
                      "reject",
                      () => allocation.rejectProposal(lot.id, reason),
                      a.done.reject,
                    )
                  }
                />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Header({ lot }: { lot: Lot }) {
  const { locale, t } = useI18n();
  const f = t.lots.form;
  const facts = [
    t.domain.lotType[lot.type],
    t.domain.condition[lot.condition],
    t.domain.separation[lot.separation],
    lot.expiryDate
      ? `${t.domain.expiryDateType[lot.expiryDateType]}: ${formatCalendarDate(locale, lot.expiryDate)}`
      : t.lots.detail.noExpiry,
    lot.reportedContamination ? f.reportedContamination : null,
    t.domain.zone[lot.location.zone],
  ].filter(Boolean);

  return (
    <div>
      <Link
        href={`/${locale}/allocation`}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t.allocation.back}
      </Link>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {t.domain.category[lot.category]} · {formatKg(locale, lot.quantity)}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <LotStatusBadge status={lot.status} />
            {lot.source === "demo" && <DemoBadge />}
          </div>
          <p className="mt-2 text-sm text-muted">{facts.join(" · ")}</p>
        </div>
        <LinkButton
          href={`/${locale}/lots/${lot.id}`}
          variant="secondary"
          size="sm"
        >
          <ExternalLink className="size-3.5" aria-hidden />
          {t.allocation.viewLot}
        </LinkButton>
      </div>
    </div>
  );
}

function InspectionCard({
  lot,
  busy,
  onRecord,
}: {
  lot: Lot;
  busy: boolean;
  onRecord: (result: "approved" | "rejected", note: string) => void;
}) {
  const { t } = useI18n();
  const i = t.allocation.inspection;
  const [note, setNote] = useState("");
  return (
    <Card>
      <CardHeader title={i.title} hint={i.hint} />
      <div className="flex flex-col gap-3 p-5">
        <p className="text-sm">
          <span className="text-muted">{i.status}: </span>
          <span className="font-medium">
            {t.domain.humanInspection[lot.humanInspection]}
          </span>
        </p>
        <label htmlFor="inspection-note" className="text-sm font-medium">
          {i.note}
        </label>
        <textarea
          id="inspection-note"
          rows={2}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={controlClasses()}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={busy || lot.humanInspection === "approved"}
            onClick={() => onRecord("approved", note)}
          >
            {i.approve}
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={busy || lot.humanInspection === "rejected"}
            onClick={() => onRecord("rejected", note)}
          >
            {i.reject}
          </Button>
        </div>
      </div>
    </Card>
  );
}

function ClosedLot({
  assignments,
  operatorName,
}: {
  assignments: Assignment[];
  operatorName: (id: string) => string;
}) {
  const { locale, t } = useI18n();
  const c = t.allocation.current;
  const current = assignments
    .filter((x) => ["confirmed", "received", "processed"].includes(x.status))
    .at(-1);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">{t.allocation.notOpen}</p>
      {current && (
        <Card>
          <CardHeader title={c.title} />
          <dl className="grid gap-4 p-5 sm:grid-cols-2">
            <Item label={c.operator}>{operatorName(current.operatorId)}</Item>
            <Item label={c.quantity}>
              {formatKg(locale, current.assignedQuantityKg)}
            </Item>
            <Item label={c.score}>{current.score}</Item>
            {current.confirmedAt && (
              <Item label={c.confirmedAt}>
                {formatDateTime(locale, current.confirmedAt)}
              </Item>
            )}
          </dl>
        </Card>
      )}
    </div>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium">{children}</dd>
    </div>
  );
}
