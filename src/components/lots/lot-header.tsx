"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { formatCalendarDate, formatKg } from "@/lib/i18n/format";
import { LinkButton } from "@/components/ui/button";
import type { Lot } from "@/types";
import { DemoBadge, LotStatusBadge } from "./lot-badges";

/** Title block shared by the allocation and tracking screens of a lot. */
export function LotHeader({
  lot,
  backHref,
  backLabel,
  subtitle,
}: {
  lot: Lot;
  backHref: string;
  backLabel: string;
  /** Extra line under the facts, e.g. the assigned operator. */
  subtitle?: ReactNode;
}) {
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
      <Link href={backHref} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />
        {backLabel}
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
          {subtitle && <p className="mt-1 text-sm">{subtitle}</p>}
        </div>
        <LinkButton href={`/${locale}/lots/${lot.id}`} variant="secondary" size="sm">
          <ExternalLink className="size-3.5" aria-hidden />
          {t.allocation.viewLot}
        </LinkButton>
      </div>
    </div>
  );
}
