"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { CircleHelp, Send, ShieldAlert } from "lucide-react";
import { getServices } from "@/features/app-services";
import { outcomeOf } from "@/features/matching/checks";
import type { Evaluation } from "@/features/matching/evaluate";
import { isHazardous, WASTE_CATALOG } from "@/features/waste/catalog";
import { useAsyncData } from "@/hooks/use-async-data";
import { useCurrentUser } from "@/hooks/use-workspace";
import { useI18n } from "@/lib/i18n/client";
import { interpolate, plural } from "@/lib/i18n/format";
import { setFlash } from "@/lib/flash";
import { toIsoDate } from "@/lib/utils/dates";
import { cn } from "@/lib/utils/cn";
import { ErrorBanner, ErrorState, LoadingState } from "@/components/ui/async-state";
import { Badge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/demo-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { controlClasses, Field } from "@/components/ui/field";
import { LEVEL_TONE } from "@/components/matching/destination-result";
import { CATEGORY_ICONS, quantityLabel } from "@/components/waste/waste-labels";
import {
  DELIVERY_MODES,
  NEIGHBORHOODS,
  isDeliveryMode,
  isNeighborhood,
  type DeliveryMode,
  type Neighborhood,
  type User,
  type WasteItem,
} from "@/types";

export type NewRequestPrefill = { items?: string; mode?: string; neighborhood?: string; operator?: string };

/** Loads the acting household and its available items, then shows the form. */
export function NewRequest({ prefill }: { prefill: NewRequestPrefill }) {
  const { locale, t } = useI18n();
  const { userId } = useCurrentUser();
  const { state, reload } = useAsyncData(async () => {
    if (!userId) return null;
    const services = getServices();
    const [users, items] = await Promise.all([services.users.listUsers(), services.waste.listWasteItems(userId)]);
    return { household: users.find((u) => u.id === userId), items: items.filter((i) => i.status === "available") };
  }, [userId]);

  if (state.status === "error") return <ErrorState error={state.error} onRetry={reload} />;
  if (state.status === "loading" || !state.data?.household) return <LoadingState />;
  const { household, items } = state.data;
  if (items.length === 0) {
    return (
      <EmptyState
        icon={CircleHelp}
        message={t.requests.form.noItems}
        actions={<LinkButton href={`/${locale}/waste/new`}>{t.waste.register}</LinkButton>}
      />
    );
  }
  return <RequestForm key={household.id} household={household} items={items} prefill={prefill} />;
}

function RequestForm({ household, items, prefill }: { household: User; items: WasteItem[]; prefill: NewRequestPrefill }) {
  const { locale, t } = useI18n();
  const f = t.requests.form;
  const router = useRouter();

  const requested = (prefill.items ?? "").split(",").filter((id) => items.some((i) => i.id === id));
  const [selected, setSelected] = useState<string[]>(requested);
  const first = items.find((i) => i.id === requested[0]);
  const [mode, setMode] = useState<DeliveryMode>(
    isDeliveryMode(prefill.mode) ? prefill.mode : (first?.preferredMode ?? "pickup"),
  );
  const [neighborhood, setNeighborhood] = useState<Neighborhood>(
    isNeighborhood(prefill.neighborhood) ? prefill.neighborhood : (first?.neighborhood ?? household.neighborhood),
  );
  const [operatorId, setOperatorId] = useState(prefill.operator ?? "");
  const [address, setAddress] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [timeSlot, setTimeSlot] = useState("");
  const [notes, setNotes] = useState("");
  const [sending, setSending] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);

  const chosen = items.filter((i) => selected.includes(i.id));
  const batteries = chosen.filter((i) => i.category === "batteries").length;
  const mixed = batteries > 0 && batteries < chosen.length;
  const canMatch = chosen.length > 0 && !mixed;

  const { state } = useAsyncData(
    async () => (canMatch ? getServices().matching.findDestinations(selected, { mode, neighborhood }) : []),
    [selected.join(","), mode, neighborhood, canMatch],
  );
  const options = state.status === "ready" ? state.data.filter((e) => e.level !== "not_compatible") : [];
  const hidden = state.status === "ready" ? state.data.length - options.length : 0;
  // A choice that the current selection no longer allows is dropped, not kept silently.
  const destination = options.find((e) => e.operator.id === operatorId);
  const today = toIsoDate(new Date());
  const dateInvalid = preferredDate !== "" && preferredDate < today;

  const toggle = (id: string) =>
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));

  async function send() {
    if (!destination || dateInvalid) return;
    setSending(true);
    setSubmitError(null);
    try {
      const request = await getServices().requests.createRequest(household.id, {
        wasteItemIds: selected,
        requestType: mode,
        operatorId: destination.operator.id,
        neighborhood,
        address,
        preferredDate,
        preferredTimeSlot: timeSlot,
        notes,
      });
      setFlash(f.sent);
      router.push(`/${locale}/requests/${encodeURIComponent(request.id)}`);
    } catch (error) {
      setSubmitError(error);
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Step number={1} title={f.steps.items} hint={f.itemsHint}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {items.map((item) => {
            const Icon = CATEGORY_ICONS[item.category];
            const blocked = WASTE_CATALOG[item.subtype].needsGuidance;
            const checked = selected.includes(item.id);
            return (
              <li key={item.id}>
                <label
                  className={cn(
                    "flex h-full items-start gap-3 rounded-xl border p-3 has-focus-visible:outline-2 has-focus-visible:outline-brand-600",
                    blocked ? "cursor-not-allowed bg-canvas/60 text-muted" : "cursor-pointer",
                    checked ? "border-brand-600 bg-brand-50" : "border-border",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={blocked}
                    onChange={() => toggle(item.id)}
                    className="mt-1 accent-brand-600"
                  />
                  <Icon className="mt-0.5 size-4 shrink-0 text-brand-700" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{item.name}</span>
                    <span className="block text-xs text-muted">
                      {t.domain.subtype[item.subtype]} · {quantityLabel(locale, t, item.quantity, item.unit)}
                    </span>
                    {blocked && <span className="mt-1 block text-xs">{f.guidanceDisabled}</span>}
                    {isHazardous(item) && (
                      <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium">
                        <ShieldAlert className="size-3.5 text-accent" aria-hidden />
                        {t.waste.hazardous}
                      </span>
                    )}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        {mixed && (
          <p role="alert" className="flex items-start gap-2 rounded-lg border-l-2 border-accent bg-accent-soft px-4 py-3 text-sm">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
            {t.errors.mixed_batteries}
          </p>
        )}
      </Step>

      <Step number={2} title={f.steps.mode}>
        <div className="grid gap-2 sm:grid-cols-2">
          {DELIVERY_MODES.map((m) => (
            <label
              key={m}
              className={cn(
                "flex cursor-pointer flex-col gap-1 rounded-xl border p-3 has-focus-visible:outline-2 has-focus-visible:outline-brand-600",
                mode === m ? "border-brand-600 bg-brand-50" : "border-border hover:bg-canvas",
              )}
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="radio"
                  name="mode"
                  checked={mode === m}
                  onChange={() => setMode(m)}
                  className="accent-brand-600"
                />
                {t.domain.deliveryMode[m]}
              </span>
              <span className="pl-6 text-xs text-muted">{t.waste.form.modeHint[m]}</span>
            </label>
          ))}
        </div>
        {mode === "pickup" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="request-neighborhood" label={f.neighborhood}>
              <select
                id="request-neighborhood"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value as Neighborhood)}
                className={controlClasses()}
              >
                {NEIGHBORHOODS.map((n) => (
                  <option key={n} value={n}>
                    {t.domain.neighborhood[n]}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="request-address" label={f.address} hint={f.addressHint}>
              <input
                id="request-address"
                maxLength={200}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                aria-describedby="request-address-hint"
                className={controlClasses()}
              />
            </Field>
          </div>
        )}
      </Step>

      <Step number={3} title={f.steps.destination}>
        {!canMatch ? (
          <p className="text-sm text-muted">{mixed ? f.fixSelection : f.chooseItems}</p>
        ) : state.status === "loading" ? (
          <LoadingState />
        ) : options.length === 0 ? (
          <p className="text-sm font-medium">{f.noDestinations}</p>
        ) : (
          <div role="radiogroup" aria-label={f.steps.destination} className="flex flex-col gap-2">
            {options.map((evaluation) => (
              <DestinationOption
                key={evaluation.operator.id}
                evaluation={evaluation}
                checked={destination?.operator.id === evaluation.operator.id}
                onChoose={() => setOperatorId(evaluation.operator.id)}
              />
            ))}
          </div>
        )}
        {canMatch && hidden > 0 && (
          <p className="text-xs text-muted">
            {plural(locale, f.hiddenIncompatible, hidden)} {f.seeWhy}
          </p>
        )}
      </Step>

      <Step number={4} title={f.steps.details}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="request-date" label={f.preferredDate} error={dateInvalid ? f.invalidDate : undefined}>
            <input
              id="request-date"
              type="date"
              min={today}
              value={preferredDate}
              onChange={(e) => setPreferredDate(e.target.value)}
              aria-invalid={dateInvalid || undefined}
              className={controlClasses(dateInvalid)}
            />
          </Field>
          <Field id="request-slot" label={f.timeSlot}>
            <input
              id="request-slot"
              maxLength={60}
              placeholder={f.timeSlotPlaceholder}
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value)}
              className={controlClasses()}
            />
          </Field>
          <Field id="request-notes" label={f.notes} className="sm:col-span-2">
            <textarea
              id="request-notes"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={controlClasses()}
            />
          </Field>
        </div>

        <div className="flex flex-col gap-3 rounded-xl bg-canvas px-4 py-3 text-sm">
          {destination ? (
            <p className="font-medium">
              {interpolate(f.summary, {
                items: plural(locale, t.requests.items, chosen.length),
                operator: destination.operator.name,
              })}
            </p>
          ) : (
            <p className="text-muted">{f.chooseDestination}</p>
          )}
          <p className="text-xs text-muted">{f.pendingNote}</p>
        </div>
        {submitError !== null && <ErrorBanner error={submitError} />}
        <Button onClick={send} disabled={!destination || mixed || dateInvalid || sending} className="self-end">
          <Send className="size-4" aria-hidden />
          {sending ? f.sending : f.send}
        </Button>
      </Step>
    </div>
  );
}

function DestinationOption({
  evaluation,
  checked,
  onChoose,
}: {
  evaluation: Evaluation;
  checked: boolean;
  onChoose: () => void;
}) {
  const { t } = useI18n();
  const { operator, level, checks } = evaluation;
  const pending = [...new Set(checks.filter((c) => outcomeOf(c) === "pending").map((c) => c.code))];
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border p-3 has-focus-visible:outline-2 has-focus-visible:outline-brand-600",
        checked ? "border-brand-600 bg-brand-50" : "border-border hover:bg-canvas",
      )}
    >
      <input type="radio" name="destination" checked={checked} onChange={onChoose} className="mt-1 accent-brand-600" />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">{operator.name}</span>
          {operator.isDemo && <DemoBadge />}
          <Badge tone={LEVEL_TONE[level]}>{t.matching.level[level]}</Badge>
        </span>
        <span className="text-xs text-muted">
          {t.domain.operatorType[operator.type]}
          {operator.neighborhood && ` · ${t.domain.neighborhood[operator.neighborhood]}`}
          {operator.schedule && ` · ${operator.schedule}`}
        </span>
        {pending.length > 0 && (
          <span className="text-xs">
            {t.requests.form.confirmationNeeded} {pending.map((code) => t.reasons[code]).join(" ")}
          </span>
        )}
      </span>
    </label>
  );
}

function Step({ number, title, hint, children }: { number: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5">
      <header className="flex items-start gap-3">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-700 text-xs font-semibold text-sand">
          {number}
        </span>
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {hint && <p className="text-xs text-muted">{hint}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}
