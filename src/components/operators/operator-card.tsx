"use client";

import type { ReactNode } from "react";
import { Check, Clock, MapPin, Minus, Phone, ShieldAlert, Truck, Warehouse } from "lucide-react";
import { WASTE_CATALOG } from "@/features/waste/catalog";
import { useI18n } from "@/lib/i18n/client";
import { formatCalendarDate } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { DemoBadge } from "@/components/ui/demo-badge";
import type { Operator, OperatorAvailability } from "@/types";

const AVAILABILITY_TONE: Record<OperatorAvailability, BadgeTone> = {
  available: "brand",
  limited: "info",
  unknown: "warning",
  unavailable: "neutral",
};

/** Catalog entry of a destination. Unknown data is said to be unknown, never filled in. */
export function OperatorCard({ operator }: { operator: Operator }) {
  const { locale, t } = useI18n();
  const d = t.destinations;
  const location = operator.neighborhood ? t.domain.neighborhood[operator.neighborhood] : null;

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
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span>{t.domain.operatorType[operator.type]}</span>
          {location && (
            <>
              <span aria-hidden>·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3" aria-hidden />
                {location}
              </span>
            </>
          )}
        </p>
        {operator.description && <p className="text-sm">{operator.description}</p>}
        <div className="flex flex-wrap gap-2">
          {!operator.active && <Badge tone="neutral">{d.inactive}</Badge>}
          <Badge tone={AVAILABILITY_TONE[operator.availability]}>
            {`${d.availability}: ${t.domain.availability[operator.availability]}`}
          </Badge>
        </div>
      </header>

      <ul className="grid grid-cols-2 gap-2 text-xs">
        <Service icon={Warehouse} label={d.dropOff} offered={operator.services.dropOff} />
        <Service icon={Truck} label={d.pickup} offered={operator.services.pickup} />
      </ul>

      <section>
        <h3 className="mb-1.5 text-xs font-medium text-muted">{d.materials}</h3>
        <ul className="flex flex-col gap-2">
          {operator.acceptedCategories.map((category) => {
            const subtypes = operator.acceptedSubtypes.filter((s) => WASTE_CATALOG[s].category === category);
            return (
              <li key={category} className="text-sm">
                <span className="font-medium">{t.domain.category[category]}</span>
                <span className="text-muted">
                  {": "}
                  {subtypes.length > 0
                    ? subtypes.map((s) => t.domain.subtype[s]).join(", ")
                    : d.subtypesNotSpecified}
                </span>
              </li>
            );
          })}
        </ul>
        {operator.acceptsDamagedBatteries && (
          <p className="mt-2 flex items-start gap-1.5 text-xs">
            <ShieldAlert className="mt-px size-3.5 shrink-0 text-accent" aria-hidden />
            {d.acceptsDamagedBatteries}
          </p>
        )}
      </section>

      {operator.services.pickup && (
        <Detail label={d.coverage}>
          {operator.coverageNeighborhoods?.length
            ? operator.coverageNeighborhoods.map((n) => t.domain.neighborhood[n]).join(", ")
            : d.coverageUnknown}
        </Detail>
      )}

      <Detail label={d.conditions}>
        {operator.receptionConditions ?? <span className="text-muted">{d.conditionsUnknown}</span>}
      </Detail>

      {(operator.schedule || operator.address || operator.contactPhone || operator.website) && (
        <ul className="flex flex-col gap-1 text-xs text-muted">
          {operator.schedule && (
            <li className="flex items-start gap-1.5">
              <Clock className="mt-px size-3.5 shrink-0" aria-hidden />
              {operator.schedule}
            </li>
          )}
          {operator.address && (
            <li className="flex items-start gap-1.5">
              <MapPin className="mt-px size-3.5 shrink-0" aria-hidden />
              {operator.address}
            </li>
          )}
          {operator.contactPhone && (
            <li className="flex items-start gap-1.5">
              <Phone className="mt-px size-3.5 shrink-0" aria-hidden />
              {operator.contactPhone}
            </li>
          )}
          {operator.website && (
            <li>
              <a href={operator.website} target="_blank" rel="noreferrer" className="underline hover:text-ink">
                {operator.website}
              </a>
            </li>
          )}
        </ul>
      )}

      <footer className="mt-auto flex flex-col gap-1 border-t border-border pt-3 text-[11px] text-muted">
        <p>
          {d.authorization}: {t.domain.authorization[operator.authorizationStatus]} · {d.lastVerified}:{" "}
          {operator.lastVerifiedAt ? formatCalendarDate(locale, operator.lastVerifiedAt) : d.neverVerified}
        </p>
        {operator.dataSource && (
          <p>
            {d.source}: {operator.dataSource}
          </p>
        )}
        {operator.isDemo && <p className="font-medium text-ink">{d.demoDisclaimer}</p>}
      </footer>
    </article>
  );
}

function Service({ icon: Icon, label, offered }: { icon: typeof Truck; label: string; offered: boolean }) {
  const { t } = useI18n();
  const State = offered ? Check : Minus;
  return (
    <li
      className={cn(
        "flex items-center gap-2 rounded-lg border px-2.5 py-2",
        offered ? "border-brand-100 bg-brand-50 text-brand-700" : "border-border text-muted",
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">{label}</span>
      <State className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only">{offered ? t.common.yes : t.common.no}</span>
    </li>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1 text-xs font-medium text-muted">{label}</h3>
      <p className="text-sm">{children}</p>
    </section>
  );
}
