"use client";

import { useState, type ReactNode } from "react";
import { ArrowLeft, Ban, Check, FlaskConical, MapPin } from "lucide-react";
import { getServices } from "@/features/app-services";
import { isActiveRequest, REQUEST_PROGRESS, canPerform } from "@/features/requests/transitions";
import type { RequestDetail as Detail } from "@/features/requests/request.service";
import { useActionRunner } from "@/hooks/use-action-runner";
import { useAsyncData } from "@/hooks/use-async-data";
import { useI18n } from "@/lib/i18n/client";
import { formatCalendarDate, formatDateTime } from "@/lib/i18n/format";
import { clearFlash, useFlash } from "@/lib/flash";
import { cn } from "@/lib/utils/cn";
import { ErrorState, LoadingState } from "@/components/ui/async-state";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DemoBadge } from "@/components/ui/demo-badge";
import { CATEGORY_ICONS, quantityLabel } from "@/components/waste/waste-labels";
import type { RequestAction } from "@/features/requests/transitions";
import type { RequestStatus } from "@/types";
import { RequestStatusBadge, useNextStep } from "./request-labels";

export function RequestDetail({ requestId }: { requestId: string }) {
  const { locale, t } = useI18n();
  const { state, reload } = useAsyncData(() => getServices().requests.getRequestDetail(requestId), [requestId]);
  const { busy, run, feedback } = useActionRunner(reload);
  const flash = useFlash();

  return (
    <div className="flex flex-col gap-5">
      <LinkButton variant="ghost" size="sm" href={`/${locale}/requests`} className="self-start">
        <ArrowLeft className="size-3.5" aria-hidden />
        {t.requests.back}
      </LinkButton>
      {flash && (
        <p role="status" className="flex items-center gap-2 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-700">
          <Check className="size-4 shrink-0" aria-hidden />
          {flash}
        </p>
      )}
      {feedback}
      {state.status === "loading" ? (
        <LoadingState />
      ) : state.status === "error" ? (
        <ErrorState error={state.error} onRetry={reload} />
      ) : (
        <Content
          detail={state.data}
          busy={busy === "cancel"}
          onCancel={(reason) => {
            clearFlash();
            run("cancel", () => getServices().requests.cancelRequest(requestId, reason), t.requests.cancelled);
          }}
        />
      )}
    </div>
  );
}

function Content({ detail, busy, onCancel }: { detail: Detail; busy: boolean; onCancel: (reason: string) => void }) {
  const { locale, t } = useI18n();
  const r = t.requests;
  const { request, items, operator, events } = detail;
  const nextStep = useNextStep();

  return (
    <>
      <header className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">{operator?.name ?? r.detail.noDestination}</h2>
          {operator?.isDemo && <DemoBadge />}
          <RequestStatusBadge status={request.status} />
        </div>
        <p className="text-sm">{nextStep(request)}</p>
        {isActiveRequest(request.status) && <Progress status={request.status} />}
        {request.confirmationType === "demo" && (
          <p className="flex items-start gap-1.5 text-xs text-muted">
            <FlaskConical className="mt-px size-3.5 shrink-0 text-accent" aria-hidden />
            {r.detail.demoConfirmation}
          </p>
        )}
      </header>

      <div className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader title={r.detail.items} />
            <ul className="divide-y divide-border">
              {items.map((item) => {
                const Icon = CATEGORY_ICONS[item.category];
                return (
                  <li key={item.id} className="flex items-center gap-3 px-5 py-3">
                    <Icon className="size-4 shrink-0 text-brand-700" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-xs text-muted">
                        {t.domain.subtype[item.subtype]} · {quantityLabel(locale, t, item.quantity, item.unit)} ·{" "}
                        {t.domain.condition[item.condition]}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card>
            <CardHeader title={r.detail.history} />
            <ol className="flex flex-col gap-4 px-5 py-4">
              {events.map((event, index) => (
                <li key={event.id} className="relative flex gap-3">
                  <span
                    className={cn(
                      "mt-1.5 size-2.5 shrink-0 rounded-full",
                      index === events.length - 1 ? "bg-brand-600" : "bg-brand-100",
                    )}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      {r.action[event.action as RequestAction] ?? event.action}
                    </p>
                    <p className="text-xs text-muted">
                      {formatDateTime(locale, event.createdAt)} · {r.actor[event.actorType]}
                    </p>
                    {event.note && <p className="mt-1 text-sm">{event.note}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <aside className="flex flex-col gap-5">
          <Card>
            <dl className="flex flex-col gap-3 px-5 py-4 text-sm">
              <Row label={r.detail.mode}>{t.domain.deliveryMode[request.requestType]}</Row>
              {request.requestType === "pickup" && (
                <Row label={r.detail.neighborhood}>{t.domain.neighborhood[request.neighborhood]}</Row>
              )}
              {request.requestType === "dropoff" && operator?.address && (
                <Row label={t.matching.location}>
                  <span className="inline-flex items-start gap-1">
                    <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    {operator.address}
                  </span>
                </Row>
              )}
              {request.address && <Row label={r.detail.address}>{request.address}</Row>}
              {request.preferredDate && (
                <Row label={r.detail.preferredDate}>{formatCalendarDate(locale, request.preferredDate)}</Row>
              )}
              {request.preferredTimeSlot && <Row label={r.detail.timeSlot}>{request.preferredTimeSlot}</Row>}
              {request.scheduledFor && (
                <Row label={r.detail.scheduledFor}>{formatDateTime(locale, request.scheduledFor)}</Row>
              )}
              <Row label={r.detail.confirmation}>{t.domain.confirmationType[request.confirmationType]}</Row>
              {request.rejectionReason && <Row label={r.detail.rejectionReason}>{request.rejectionReason}</Row>}
              {request.notes && <Row label={r.detail.notes}>{request.notes}</Row>}
              {operator?.receptionConditions && (
                <Row label={t.destinations.conditions}>{operator.receptionConditions}</Row>
              )}
            </dl>
          </Card>
          {canPerform(request.status, "cancel") && <CancelRequest busy={busy} onConfirm={onCancel} />}
        </aside>
      </div>
    </>
  );
}

/** Sent → accepted → scheduled → delivered, with the current step highlighted. */
function Progress({ status }: { status: RequestStatus }) {
  const { t } = useI18n();
  // "Under review" is still waiting for the answer: the first step.
  const current = REQUEST_PROGRESS.indexOf(status === "under_review" ? "pending" : status);
  return (
    <ol aria-label={t.requests.detail.progress} className="grid grid-cols-4 gap-2">
      {REQUEST_PROGRESS.map((step, index) => (
        <li key={step} aria-current={index === current ? "step" : undefined} className="flex flex-col gap-1.5">
          <span className={cn("h-1.5 rounded-full", index <= current ? "bg-brand-600" : "bg-border")} />
          <span className={cn("text-[11px]", index === current ? "font-semibold" : "text-muted")}>
            {t.requests.progressStep[step as keyof typeof t.requests.progressStep]}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Two-step cancel; the reason is optional. */
function CancelRequest({ busy, onConfirm }: { busy: boolean; onConfirm: (reason: string) => void }) {
  const { t } = useI18n();
  const r = t.requests;
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  if (!open) {
    return (
      <Button variant="ghost" onClick={() => setOpen(true)} className="self-start">
        <Ban className="size-4" aria-hidden />
        {r.cancel}
      </Button>
    );
  }
  return (
    <Card className="border-accent/50">
      <div className="flex flex-col gap-3 p-5">
        <h2 className="text-sm font-semibold">{r.cancelTitle}</h2>
        <p className="text-xs text-muted">{r.cancelHint}</p>
        <label htmlFor="cancel-reason" className="text-sm font-medium">
          {r.cancelReason}
        </label>
        <textarea
          id="cancel-reason"
          rows={2}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="block w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="danger" disabled={busy} onClick={() => onConfirm(reason)}>
            {r.cancelConfirm}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => setOpen(false)}>
            {t.common.keep}
          </Button>
        </div>
      </div>
    </Card>
  );
}
