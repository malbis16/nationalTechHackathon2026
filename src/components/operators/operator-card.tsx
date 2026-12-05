"use client";

import { useState, type FormEvent } from "react";
import { Check, MapPin, Pencil } from "lucide-react";
import { getServices } from "@/features/app-services";
import { availableCapacityKg } from "@/features/operators/operator.schema";
import { useI18n } from "@/lib/i18n/client";
import { formatKg, interpolate } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";
import { ErrorBanner } from "@/components/ui/async-state";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { controlClasses, describedBy, Field } from "@/components/ui/field";
import { DemoBadge } from "@/components/lots/lot-badges";
import { OPERATOR_AVAILABILITY, type Operator, type OperatorAvailability } from "@/types";

const AVAILABILITY_TONE: Record<OperatorAvailability, BadgeTone> = {
  confirmed: "info",
  unconfirmed: "warning",
  unavailable: "neutral",
};

export function OperatorCard({ operator, onSaved }: { operator: Operator; onSaved: () => void }) {
  const { locale, t } = useI18n();
  const o = t.operators;
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  const available = availableCapacityKg(operator);
  const usedPct = operator.maxCapacityKg > 0 ? (operator.committedKg / operator.maxCapacityKg) * 100 : 100;
  const nearlyFull = available < operator.maxCapacityKg * 0.25;

  return (
    <article
      className={cn(
        "flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5",
        !operator.active && "bg-canvas/70",
      )}
    >
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-semibold">{operator.name}</h2>
          {operator.isDemo && <DemoBadge />}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>{t.domain.operatorType[operator.type]}</span>
          <span aria-hidden>·</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3" aria-hidden />
            {t.domain.zone[operator.zone]}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={operator.active ? "brand" : "neutral"}>{operator.active ? o.active : o.inactive}</Badge>
          <Badge tone={AVAILABILITY_TONE[operator.availability]}>
            {`${o.availability}: ${t.domain.availability[operator.availability]}`}
          </Badge>
        </div>
      </header>

      <section>
        <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
          <h3 className="font-medium">{o.capacity}</h3>
          <span className="text-xs text-muted">
            {interpolate(o.capacitySummary, {
              available: formatKg(locale, available),
              max: formatKg(locale, operator.maxCapacityKg),
            })}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-brand-50" aria-hidden>
          <div
            className={cn("h-full rounded-full", nearlyFull ? "bg-accent" : "bg-brand-600")}
            style={{ width: `${Math.min(100, usedPct)}%` }}
          />
        </div>
        <p className="mt-1.5 text-xs text-muted">
          {interpolate(o.committed, { committed: formatKg(locale, operator.committedKg) })}
        </p>
      </section>

      <Chips title={o.acceptedCategories}>
        {operator.acceptedCategories.map((c) => t.domain.category[c])}
      </Chips>
      <Chips title={o.acceptedConditions}>
        {operator.acceptedConditions.map((c) => t.domain.condition[c])}
      </Chips>

      <section>
        <h3 className="mb-1.5 text-xs font-medium text-muted">{o.requirements}</h3>
        <ul className="flex flex-col gap-1 text-sm">
          <li>{operator.requiresSeparatedMaterial ? o.requiresSeparated : o.acceptsMixed}</li>
          <li>{operator.rejectsReportedContamination ? o.rejectsContamination : o.acceptsContamination}</li>
        </ul>
      </section>

      <div className="mt-auto border-t border-border pt-4">
        {editing ? (
          <SettingsForm
            operator={operator}
            onCancel={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              setSaved(true);
              onSaved();
            }}
          />
        ) : (
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSaved(false);
                setEditing(true);
              }}
            >
              <Pencil className="size-3.5" aria-hidden />
              {o.edit}
            </Button>
            {saved && (
              <span role="status" className="inline-flex items-center gap-1 text-xs text-brand-700">
                <Check className="size-3.5" aria-hidden />
                {o.saved}
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function Chips({ title, children }: { title: string; children: string[] }) {
  return (
    <section>
      <h3 className="mb-1.5 text-xs font-medium text-muted">{title}</h3>
      <ul className="flex flex-wrap gap-1.5">
        {children.map((label) => (
          <li key={label} className="rounded-md bg-canvas px-2 py-0.5 text-xs">
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}

function SettingsForm({
  operator,
  onCancel,
  onSaved,
}: {
  operator: Operator;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { locale, t } = useI18n();
  const o = t.operators;
  const [maxCapacity, setMaxCapacity] = useState(String(operator.maxCapacityKg));
  const [availability, setAvailability] = useState(operator.availability);
  const [active, setActive] = useState(operator.active);
  const [error, setError] = useState<unknown>(null);
  const [capacityInvalid, setCapacityInvalid] = useState(false);
  const [busy, setBusy] = useState(false);

  const ids = {
    max: `${operator.id}-max`,
    availability: `${operator.id}-availability`,
    active: `${operator.id}-active`,
  };
  const hint = interpolate(o.maxCapacityHint, { committed: formatKg(locale, operator.committedKg) });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const maxCapacityKg = maxCapacity.trim() === "" ? Number.NaN : Number(maxCapacity);
    // Same rule the service enforces, checked here to point at the field.
    if (!Number.isFinite(maxCapacityKg) || maxCapacityKg < operator.committedKg) {
      setCapacityInvalid(true);
      document.getElementById(ids.max)?.focus();
      return;
    }
    setCapacityInvalid(false);
    setBusy(true);
    try {
      await getServices().operators.updateOperatorSettings(operator.id, {
        maxCapacityKg,
        availability,
        active,
      });
      onSaved();
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3" aria-label={`${o.editTitle}: ${operator.name}`}>
      <Field id={ids.max} label={o.maxCapacity} hint={hint} error={capacityInvalid ? hint : undefined}>
        <input
          id={ids.max}
          type="number"
          inputMode="decimal"
          min={operator.committedKg}
          step="1"
          value={maxCapacity}
          onChange={(e) => setMaxCapacity(e.target.value)}
          className={controlClasses(capacityInvalid)}
          {...describedBy(ids.max, { hint, error: capacityInvalid ? hint : undefined })}
        />
      </Field>
      <Field id={ids.availability} label={o.availability}>
        <select
          id={ids.availability}
          value={availability}
          onChange={(e) => setAvailability(e.target.value as OperatorAvailability)}
          className={controlClasses()}
        >
          {OPERATOR_AVAILABILITY.map((value) => (
            <option key={value} value={value}>
              {t.domain.availability[value]}
            </option>
          ))}
        </select>
      </Field>
      <label htmlFor={ids.active} className="flex items-center gap-2 text-sm">
        <input
          id={ids.active}
          type="checkbox"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
          className="size-4 accent-brand-600"
        />
        {o.activeLabel}
      </label>
      <p className="text-xs text-muted">{o.committedHint}</p>
      {error !== null && <ErrorBanner error={error} />}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? o.saving : t.common.save}
        </Button>
        <Button variant="secondary" size="sm" onClick={onCancel} disabled={busy}>
          {t.common.cancel}
        </Button>
      </div>
    </form>
  );
}

