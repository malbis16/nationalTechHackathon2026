"use client";

import { useState, type ReactNode } from "react";
import { CircleCheck, Route, Undo2 } from "lucide-react";
import { getServices } from "@/features/app-services";
import { isOpen } from "@/features/lots/lot-status";
import type { TrackingEntry } from "@/features/tracking/tracking.service";
import { useActionRunner } from "@/hooks/use-action-runner";
import { useAsyncData } from "@/hooks/use-async-data";
import { useI18n } from "@/lib/i18n/client";
import { formatDateTime, formatKg, interpolate } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";
import { ErrorState, LoadingState } from "@/components/ui/async-state";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { controlClasses, describedBy, Field } from "@/components/ui/field";
import { ReasonConfirm } from "@/components/allocation/allocation-parts";
import { LotHeader } from "@/components/lots/lot-header";
import type { Lot } from "@/types";
import { LotTimeline } from "./lot-timeline";
import { recoveryRate } from "./tracking-inbox";

export function TrackingWorkspace({ lotId }: { lotId: string }) {
  const { locale, t } = useI18n();
  const tr = t.tracking;
  const { state, reload } = useAsyncData(() => getServices().tracking.getLotTracking(lotId), [lotId]);
  const { busy, run, feedback } = useActionRunner(reload);

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState error={state.error} onRetry={reload} />;

  const { lot, events, entry } = state.data;
  const { tracking } = getServices();

  return (
    <div className="flex flex-col gap-6">
      <LotHeader
        lot={lot}
        backHref={`/${locale}/tracking`}
        backLabel={tr.back}
        subtitle={
          entry && (
            <>
              <span className="text-muted">{tr.assignment.operator}: </span>
              <span className="font-medium">{entry.operatorName}</span>
            </>
          )
        }
      />
      {feedback}

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {!entry ? (
            <Notice>
              <p>{tr.notTracked}</p>
              {isOpen(lot.status) && <AllocationLink lot={lot} label={tr.goToAllocation} />}
            </Notice>
          ) : entry.stage === "to_receive" ? (
            <>
              <QuantityForm
                key={`reception-${entry.assignment.id}`}
                id="reception"
                copy={tr.reception}
                max={entry.assignment.assignedQuantityKg ?? 0}
                busy={busy !== null}
                onSubmit={(kg, note) =>
                  run(
                    "reception",
                    () => tracking.recordReception(entry.assignment.id, kg, note),
                    () => {
                      const released = (entry.assignment.assignedQuantityKg ?? 0) - kg;
                      return released > 0
                        ? interpolate(tr.reception.released, {
                            kg: formatKg(locale, released),
                            operator: entry.operatorName,
                          })
                        : tr.reception.done;
                    },
                  )
                }
              />
              <ReasonConfirm
                idPrefix="operator-refusal"
                buttonLabel={tr.refusal.button}
                title={tr.refusal.title}
                hint={tr.refusal.hint}
                reasonLabel={tr.refusal.reason}
                confirmLabel={tr.refusal.confirm}
                onConfirm={(reason) =>
                  run(
                    "refusal",
                    () => tracking.recordOperatorRejection(entry.assignment.id, reason),
                    tr.refusal.done,
                  )
                }
              />
            </>
          ) : entry.stage === "to_process" ? (
            <QuantityForm
              key={`processing-${entry.assignment.id}`}
              id="processing"
              copy={tr.processing}
              max={entry.assignment.receivedQuantityKg ?? 0}
              busy={busy !== null}
              onSubmit={(kg, note) =>
                run("processing", () => tracking.recordProcessing(entry.assignment.id, kg, note), tr.processing.done)
              }
            />
          ) : entry.stage === "processed" ? (
            <Notice tone="done">
              <p>{tr.completed}</p>
            </Notice>
          ) : (
            <Notice tone="warning">
              <p>{tr.returned}</p>
              <AllocationLink lot={lot} label={tr.findDestination} />
            </Notice>
          )}

          <LotTimeline events={events} />
        </div>

        {entry && (
          <div className="flex flex-col gap-6">
            <QuantityFlow lot={lot} entry={entry} />
            <AssignmentCard entry={entry} />
          </div>
        )}
      </div>
    </div>
  );
}

function Notice({ tone = "info", children }: { tone?: "info" | "done" | "warning"; children: ReactNode }) {
  const Icon = tone === "warning" ? Undo2 : CircleCheck;
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border p-4 text-sm sm:flex-row sm:items-center sm:justify-between",
        tone === "warning" ? "border-accent/40 bg-accent-soft" : "border-border bg-surface",
      )}
    >
      <div className="flex items-start gap-2">
        {tone !== "info" && (
          <Icon
            className={cn("mt-0.5 size-4 shrink-0", tone === "warning" ? "text-accent" : "text-brand-600")}
            aria-hidden
          />
        )}
        <div className="flex flex-col gap-3">{children}</div>
      </div>
    </div>
  );
}

function AllocationLink({ lot, label }: { lot: Lot; label: string }) {
  const { locale } = useI18n();
  return (
    <LinkButton href={`/${locale}/allocation/${lot.id}`} size="sm" className="self-start">
      <Route className="size-3.5" aria-hidden />
      {label}
    </LinkButton>
  );
}

/** Quantity + note form for reception and processing; validates like the service does. */
function QuantityForm({
  id,
  copy,
  max,
  busy,
  onSubmit,
}: {
  id: string;
  copy: { title: string; hint: string; quantity: string; note: string; submit: string };
  max: number;
  busy: boolean;
  onSubmit: (kg: number, note: string) => void;
}) {
  const { locale, t } = useI18n();
  const [value, setValue] = useState(String(max));
  const [note, setNote] = useState("");
  const [error, setError] = useState<string>();
  const fieldId = `${id}-quantity`;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const kg = Number(value.replace(",", "."));
    if (!value.trim() || !Number.isFinite(kg) || kg <= 0 || kg > max) {
      setError(interpolate(t.tracking.quantityError, { max: formatKg(locale, max) }));
      document.getElementById(fieldId)?.focus();
      return;
    }
    onSubmit(kg, note);
  }

  return (
    <Card>
      <CardHeader title={copy.title} hint={copy.hint} />
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 p-5">
        <Field id={fieldId} label={copy.quantity} error={error}>
          <input
            id={fieldId}
            name={fieldId}
            type="number"
            inputMode="decimal"
            min={0}
            max={max}
            step="any"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(undefined);
            }}
            className={cn(controlClasses(Boolean(error)), "max-w-48 tabular-nums")}
            {...describedBy(fieldId, { error })}
          />
        </Field>
        <Field id={`${id}-note`} label={copy.note}>
          <textarea
            id={`${id}-note`}
            rows={2}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={controlClasses()}
          />
        </Field>
        <Button type="submit" disabled={busy} className="self-start">
          {copy.submit}
        </Button>
      </form>
    </Card>
  );
}

/** Registered → assigned → received → processed, with what was lost at each step. */
function QuantityFlow({ lot, entry }: { lot: Lot; entry: TrackingEntry }) {
  const { locale, t } = useI18n();
  const f = t.tracking.flow;
  const { assignedQuantityKg: assigned, receivedQuantityKg: received, processedQuantityKg: processed } =
    entry.assignment;
  const steps: { label: string; kg: number | null; loss?: string }[] = [
    { label: f.registered, kg: lot.quantity },
    { label: f.assigned, kg: assigned },
    {
      label: f.received,
      kg: received,
      loss:
        received !== null && assigned !== null && assigned > received
          ? interpolate(f.notDelivered, { kg: formatKg(locale, assigned - received) })
          : undefined,
    },
    {
      label: f.processed,
      kg: processed,
      loss:
        processed !== null && received !== null && received > processed
          ? interpolate(f.notRecovered, { kg: formatKg(locale, received - processed) })
          : undefined,
    },
  ];
  const rate = recoveryRate(locale, entry);

  return (
    <Card>
      <CardHeader title={f.title} hint={f.hint} />
      <ol className="flex flex-col px-5 py-2">
        {steps.map((step, index) => {
          const reached = step.kg !== null;
          return (
            <li key={step.label} className="relative flex gap-3 py-2.5">
              {index < steps.length - 1 && (
                <span className="absolute top-6 bottom-[-0.5rem] left-[5px] w-px bg-border" aria-hidden />
              )}
              <span
                className={cn(
                  "relative mt-1.5 size-[11px] shrink-0 rounded-full border-2",
                  reached ? "border-brand-600 bg-brand-600" : "border-border bg-surface",
                )}
                aria-hidden
              />
              <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
                <span className={cn("text-sm", reached ? "text-ink" : "text-muted")}>{step.label}</span>
                <span className="text-sm font-medium tabular-nums">{formatKg(locale, step.kg)}</span>
                {step.loss && <span className="w-full text-xs text-muted">{step.loss}</span>}
              </div>
            </li>
          );
        })}
      </ol>
      {rate && (
        <div className="flex items-center justify-between border-t border-border px-5 py-3 text-sm">
          <span className="text-muted">{f.rate}</span>
          <span className="font-semibold tabular-nums">{rate}</span>
        </div>
      )}
    </Card>
  );
}

function AssignmentCard({ entry }: { entry: TrackingEntry }) {
  const { locale, t } = useI18n();
  const a = t.tracking.assignment;
  const { assignment } = entry;
  return (
    <Card>
      <CardHeader title={a.title} />
      <dl className="flex flex-col gap-3 p-5">
        <Item label={a.operator}>{entry.operatorName}</Item>
        <Item label={a.status}>{t.domain.assignmentStatus[assignment.status]}</Item>
        <Item label={a.score}>{assignment.score}</Item>
        {assignment.confirmedAt && <Item label={a.confirmedAt}>{formatDateTime(locale, assignment.confirmedAt)}</Item>}
        {assignment.rejectionReason && <Item label={a.rejectionReason}>{assignment.rejectionReason}</Item>}
      </dl>
    </Card>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words">{children}</dd>
    </div>
  );
}
