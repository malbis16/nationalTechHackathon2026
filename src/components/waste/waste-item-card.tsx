"use client";

import { useState } from "react";
import { Lock, MapPin, MapPinned, Pencil, ShieldAlert, Trash2 } from "lucide-react";
import { handlingNotesFor, isHazardous, WASTE_CATALOG } from "@/features/waste/catalog";
import { useI18n } from "@/lib/i18n/client";
import { formatDateTime, interpolate } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import type { WasteItem, WasteItemStatus } from "@/types";
import { CATEGORY_ICONS, quantityLabel } from "./waste-labels";

const STATUS_TONE: Record<WasteItemStatus, BadgeTone> = {
  available: "info",
  reserved: "brand",
  delivered: "dark",
};

export function WasteItemCard({
  item,
  requestId,
  busy,
  onDelete,
}: {
  item: WasteItem;
  /** Request that holds the item, when it is reserved or delivered. */
  requestId?: string;
  busy: boolean;
  onDelete: () => void;
}) {
  const { locale, t } = useI18n();
  const w = t.waste;
  const [confirming, setConfirming] = useState(false);
  const Icon = CATEGORY_ICONS[item.category];
  const hazardous = isHazardous(item);
  const notes = handlingNotesFor(item);
  const editable = item.status === "available";

  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-surface p-4 sm:flex-row sm:gap-4",
        hazardous ? "border-accent/50" : "border-border",
      )}
    >
      <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-canvas text-brand-700">
        {item.imageUrl ? (
          // Data URL stored in the browser: next/image adds nothing here.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imageUrl} alt={interpolate(w.photoAlt, { name: item.name })} className="size-full object-cover" />
        ) : (
          <Icon className="size-7" aria-hidden />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <header className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-semibold">{item.name}</h3>
            <p className="text-xs text-muted">
              {t.domain.category[item.category]} · {t.domain.subtype[item.subtype]}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {hazardous && <Badge tone="warning">{w.hazardous}</Badge>}
            {WASTE_CATALOG[item.subtype].needsGuidance && <Badge tone="warning">{w.pendingGuidance}</Badge>}
            <Badge tone={STATUS_TONE[item.status]}>{t.domain.itemStatus[item.status]}</Badge>
          </div>
        </header>

        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <div>
            <dt className="sr-only">{t.waste.form.quantity}</dt>
            <dd className="font-medium">{quantityLabel(locale, t, item.quantity, item.unit)}</dd>
          </div>
          <div>
            <dt className="inline text-muted">{t.waste.form.condition}: </dt>
            <dd className={cn("inline", hazardous && "font-medium text-accent")}>{t.domain.condition[item.condition]}</dd>
          </div>
          <div className="flex items-center gap-1 text-muted">
            <dt className="sr-only">{t.waste.form.neighborhood}</dt>
            <MapPin className="size-3.5" aria-hidden />
            <dd>{t.domain.neighborhood[item.neighborhood]}</dd>
          </div>
          <div className="text-muted">
            <dt className="sr-only">{t.waste.form.preferredMode}</dt>
            <dd>{interpolate(w.preference, { mode: t.domain.deliveryMode[item.preferredMode].toLowerCase() })}</dd>
          </div>
        </dl>

        {item.description && <p className="text-sm text-muted">{item.description}</p>}

        {notes.length > 0 && (
          <ul className="flex flex-col gap-1 rounded-lg bg-canvas px-3 py-2 text-xs">
            {notes.map((note) => (
              <li key={note} className={cn("flex items-start gap-1.5", note === "hazardous_condition" && "font-medium")}>
                <ShieldAlert
                  className={cn("mt-px size-3.5 shrink-0", note === "hazardous_condition" ? "text-accent" : "text-brand-600")}
                  aria-hidden
                />
                {t.handling[note]}
              </li>
            ))}
          </ul>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-[11px] text-muted">
            {interpolate(w.registeredOn, { date: formatDateTime(locale, item.createdAt) })}
          </p>
          {!editable ? (
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <Lock className="size-3.5" aria-hidden />
                {w.locked}
              </p>
              {requestId && (
                <LinkButton variant="secondary" size="sm" href={`/${locale}/requests/${encodeURIComponent(requestId)}`}>
                  {t.requests.viewRequest}
                </LinkButton>
              )}
            </div>
          ) : confirming ? (
            <div role="group" className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium">{interpolate(w.deleteConfirm, { name: item.name })}</span>
              <Button variant="danger" size="sm" disabled={busy} onClick={onDelete}>
                {w.deleteYes}
              </Button>
              <Button variant="secondary" size="sm" disabled={busy} onClick={() => setConfirming(false)}>
                {t.common.keep}
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1">
              <LinkButton
                variant="secondary"
                size="sm"
                href={`/${locale}/waste/${encodeURIComponent(item.id)}/destinations`}
              >
                <MapPinned className="size-3.5" aria-hidden />
                {t.matching.action}
              </LinkButton>
              <LinkButton variant="ghost" size="sm" href={`/${locale}/waste/${encodeURIComponent(item.id)}/edit`}>
                <Pencil className="size-3.5" aria-hidden />
                {t.common.edit}
              </LinkButton>
              <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
                <Trash2 className="size-3.5" aria-hidden />
                {w.delete}
              </Button>
            </div>
          )}
        </footer>
      </div>
    </article>
  );
}
