"use client";

import { useState, type ReactNode } from "react";
import { CalendarClock, Check, ClipboardList, Eye, PackageCheck, X } from "lucide-react";
import { getServices } from "@/features/app-services";
import { canPerform } from "@/features/requests/transitions";
import { useActionRunner } from "@/hooks/use-action-runner";
import { useAsyncData } from "@/hooks/use-async-data";
import { useI18n } from "@/lib/i18n/client";
import { formatCalendarDate, formatDateTime } from "@/lib/i18n/format";
import { toIsoDate } from "@/lib/utils/dates";
import { ErrorState, LoadingState } from "@/components/ui/async-state";
import { Button, LinkButton } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/demo-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { controlClasses } from "@/components/ui/field";
import { ShowSimulatedDataButton } from "@/components/ui/show-simulated-data-button";
import { RequestStatusBadge } from "@/components/requests/request-labels";
import { quantityLabel } from "@/components/waste/waste-labels";
import type { CollectionRequest, Operator, RequestStatus, User, WasteItem } from "@/types";

const GROUPS = {
  inbox: ["pending", "under_review"],
  inProgress: ["accepted", "scheduled"],
  closed: ["completed", "rejected", "cancelled"],
} as const satisfies Record<string, readonly RequestStatus[]>;
type GroupKey = keyof typeof GROUPS;

type Data = { requests: CollectionRequest[]; operators: Operator[]; users: User[]; items: WasteItem[] };
type Run = ReturnType<typeof useActionRunner>["run"];

/** Every request, as the operators see them, with the answers they can give. */
export function AdminRequests() {
  const { t } = useI18n();
  const a = t.admin;
  const { state, reload } = useAsyncData(async (): Promise<Data> => {
    const services = getServices();
    const [requests, operators, users] = await Promise.all([
      services.requests.listAllRequests(),
      services.operators.listOperators(),
      services.users.listUsers(),
    ]);
    const items = (await Promise.all(users.map((u) => services.waste.listWasteItems(u.id)))).flat();
    return { requests, operators, users, items };
  }, []);
  const { busy, run, feedback } = useActionRunner(reload);
  const [operatorId, setOperatorId] = useState("");

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState error={state.error} onRetry={reload} />;
  const data = state.data;
  if (data.requests.length === 0) {
    return <EmptyState icon={ClipboardList} message={a.empty} actions={<ShowSimulatedDataButton />} />;
  }
  const visible = data.requests.filter((r) => !operatorId || r.operatorId === operatorId);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5 sm:max-w-xs">
        <label htmlFor="admin-operator" className="text-sm font-medium">
          {a.operatorFilter}
        </label>
        <select
          id="admin-operator"
          value={operatorId}
          onChange={(e) => setOperatorId(e.target.value)}
          className={controlClasses()}
        >
          <option value="">{a.allOperators}</option>
          {data.operators.map((op) => (
            <option key={op.id} value={op.id}>
              {op.name}
            </option>
          ))}
        </select>
      </div>
      {feedback}
      {(Object.keys(GROUPS) as GroupKey[]).map((group) => {
        const requests = visible.filter((r) => (GROUPS[group] as readonly RequestStatus[]).includes(r.status));
        return (
          <section key={group} className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold">
              {a.groups[group]} <span className="font-normal text-muted">({requests.length})</span>
            </h2>
            {requests.length === 0 ? (
              <p className="text-sm text-muted">{a.groupEmpty[group]}</p>
            ) : (
              requests.map((request) => (
                <AdminRequestCard key={request.id} request={request} data={data} busy={busy} run={run} />
              ))
            )}
          </section>
        );
      })}
    </div>
  );
}

type Panel = "schedule" | "complete" | "reject" | null;

function AdminRequestCard({
  request,
  data,
  busy,
  run,
}: {
  request: CollectionRequest;
  data: Data;
  busy: string | null;
  run: Run;
}) {
  const { locale, t } = useI18n();
  const a = t.admin;
  const [panel, setPanel] = useState<Panel>(null);
  const operator = data.operators.find((op) => op.id === request.operatorId);
  const household = data.users.find((u) => u.id === request.userId);
  const items = data.items.filter((i) => request.wasteItemIds.includes(i.id));
  const requests = getServices().requests;
  const isBusy = busy === request.id;
  const act = (action: () => Promise<unknown>, done: string) => {
    setPanel(null);
    run(request.id, action, done);
  };

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{operator?.name ?? t.requests.detail.noDestination}</h3>
            {operator?.isDemo && <DemoBadge />}
          </div>
          <p className="text-xs text-muted">
            {a.household}: {household?.name ?? request.userId} · {t.domain.deliveryMode[request.requestType]}
            {request.requestType === "pickup" && ` · ${t.domain.neighborhood[request.neighborhood]}`}
          </p>
        </div>
        <RequestStatusBadge status={request.status} />
      </header>

      <ul className="flex flex-col gap-0.5 text-sm">
        {items.map((item) => (
          <li key={item.id}>
            {item.name}{" "}
            <span className="text-xs text-muted">
              · {quantityLabel(locale, t, item.quantity, item.unit)} · {t.domain.condition[item.condition]}
            </span>
          </li>
        ))}
      </ul>

      <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {request.address && <Detail label={t.requests.detail.address}>{request.address}</Detail>}
        {request.preferredDate && (
          <Detail label={t.requests.detail.preferredDate}>{formatCalendarDate(locale, request.preferredDate)}</Detail>
        )}
        {request.preferredTimeSlot && <Detail label={t.requests.detail.timeSlot}>{request.preferredTimeSlot}</Detail>}
        {request.scheduledFor && (
          <Detail label={t.requests.detail.scheduledFor}>{formatDateTime(locale, request.scheduledFor)}</Detail>
        )}
        {request.notes && <Detail label={t.requests.detail.notes}>{request.notes}</Detail>}
        {request.rejectionReason && <Detail label={t.requests.detail.rejectionReason}>{request.rejectionReason}</Detail>}
      </dl>

      {panel === "schedule" && (
        <ScheduleForm
          busy={isBusy}
          onCancel={() => setPanel(null)}
          onConfirm={(when, note) => act(() => requests.scheduleRequest(request.id, when, note), a.done.schedule)}
        />
      )}
      {panel === "complete" && (
        <TextPanel
          id={`complete-${request.id}`}
          title={a.completeTitle}
          label={a.completeReceipt}
          hint={a.completeHint}
          required
          confirmLabel={a.completeConfirm}
          busy={isBusy}
          onCancel={() => setPanel(null)}
          onConfirm={(text) => act(() => requests.completeRequest(request.id, text), a.done.complete)}
        />
      )}
      {panel === "reject" && (
        <TextPanel
          id={`reject-${request.id}`}
          title={a.rejectTitle}
          label={a.rejectReason}
          hint={a.rejectHint}
          confirmLabel={a.rejectConfirm}
          danger
          busy={isBusy}
          onCancel={() => setPanel(null)}
          onConfirm={(text) => act(() => requests.rejectRequest(request.id, text), a.done.reject)}
        />
      )}

      <footer className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        {canPerform(request.status, "accept") && (
          <Button size="sm" disabled={isBusy} onClick={() => act(() => requests.acceptRequest(request.id), a.done.accept)}>
            <Check className="size-3.5" aria-hidden />
            {a.actions.accept}
          </Button>
        )}
        {canPerform(request.status, "review") && (
          <Button
            size="sm"
            variant="secondary"
            disabled={isBusy}
            onClick={() => act(() => requests.reviewRequest(request.id), a.done.review)}
          >
            {a.actions.review}
          </Button>
        )}
        {canPerform(request.status, "schedule") && (
          <Button size="sm" disabled={isBusy} variant={request.status === "accepted" ? "primary" : "secondary"} onClick={() => setPanel("schedule")}>
            <CalendarClock className="size-3.5" aria-hidden />
            {request.status === "scheduled" ? a.actions.reschedule : a.actions.schedule}
          </Button>
        )}
        {canPerform(request.status, "complete") && (
          <Button
            size="sm"
            variant={request.status === "scheduled" ? "primary" : "secondary"}
            disabled={isBusy}
            onClick={() => setPanel("complete")}
          >
            <PackageCheck className="size-3.5" aria-hidden />
            {a.actions.complete}
          </Button>
        )}
        {canPerform(request.status, "reject") && (
          <Button size="sm" variant="ghost" disabled={isBusy} onClick={() => setPanel("reject")}>
            <X className="size-3.5" aria-hidden />
            {a.actions.reject}
          </Button>
        )}
        <LinkButton
          size="sm"
          variant="ghost"
          href={`/${locale}/requests/${encodeURIComponent(request.id)}`}
          className="ml-auto"
        >
          <Eye className="size-3.5" aria-hidden />
          {a.viewDetail}
        </LinkButton>
      </footer>
      {canPerform(request.status, "accept") && <p className="-mt-1 text-[11px] text-muted">{a.acceptHint}</p>}
    </article>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="inline text-muted">{label}: </dt>
      <dd className="inline">{children}</dd>
    </div>
  );
}

/** Tomorrow at 10:00, as a datetime-local value. */
function defaultWhen() {
  const tomorrow = new Date(Date.now() + 86_400_000);
  return `${toIsoDate(tomorrow)}T10:00`;
}

function ScheduleForm({
  busy,
  onCancel,
  onConfirm,
}: {
  busy: boolean;
  onCancel: () => void;
  onConfirm: (when: string, note: string) => void;
}) {
  const { t } = useI18n();
  const a = t.admin;
  const [when, setWhen] = useState(defaultWhen);
  const [note, setNote] = useState("");
  const invalid = !when || Number.isNaN(Date.parse(when));
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-canvas p-4">
      <h4 className="text-sm font-semibold">{a.scheduleTitle}</h4>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {a.scheduleWhen}
          <input
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            aria-invalid={invalid || undefined}
            className={controlClasses(invalid)}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {a.scheduleNote}
          <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className={controlClasses()} />
        </label>
      </div>
      {invalid && <p className="text-xs font-medium">{a.invalidWhen}</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy || invalid} onClick={() => onConfirm(new Date(when).toISOString(), note)}>
          {a.scheduleConfirm}
        </Button>
        <Button size="sm" variant="secondary" disabled={busy} onClick={onCancel}>
          {t.common.cancel}
        </Button>
      </div>
    </div>
  );
}

function TextPanel({
  id,
  title,
  label,
  hint,
  required,
  danger,
  confirmLabel,
  busy,
  onCancel,
  onConfirm,
}: {
  id: string;
  title: string;
  label: string;
  hint: string;
  required?: boolean;
  danger?: boolean;
  confirmLabel: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (text: string) => void;
}) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [missing, setMissing] = useState(false);
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-canvas p-4">
      <h4 className="text-sm font-semibold">{title}</h4>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <textarea
        id={id}
        rows={2}
        maxLength={500}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setMissing(false);
        }}
        aria-invalid={missing || undefined}
        aria-describedby={`${id}-hint`}
        className={controlClasses(missing)}
      />
      <p id={`${id}-hint`} className="text-xs text-muted">
        {missing ? <span className="font-medium text-ink">{t.errors.evidence_required}</span> : hint}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={danger ? "danger" : "primary"}
          disabled={busy}
          onClick={() => {
            // Same rule as the service, checked here to keep the message next to the field.
            if (required && !text.trim()) {
              setMissing(true);
              document.getElementById(id)?.focus();
              return;
            }
            onConfirm(text);
          }}
        >
          {confirmLabel}
        </Button>
        <Button size="sm" variant="secondary" disabled={busy} onClick={onCancel}>
          {t.common.cancel}
        </Button>
      </div>
    </div>
  );
}

