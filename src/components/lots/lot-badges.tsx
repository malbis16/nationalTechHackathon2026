"use client";

import { FlaskConical } from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/client";
import type { LotStatus } from "@/types";

const STATUS_TONE: Record<LotStatus, BadgeTone> = {
  draft: "neutral",
  pending_review: "warning",
  evaluated: "info",
  proposed: "brand",
  assigned: "strong",
  received: "dark",
  processed: "dark",
  rejected: "warning",
  cancelled: "neutral",
};

export function LotStatusBadge({ status }: { status: LotStatus }) {
  const { t } = useI18n();
  return <Badge tone={STATUS_TONE[status]}>{t.domain.lotStatus[status]}</Badge>;
}

/** Marks fictitious data so it is never mistaken for real results. */
export function DemoBadge() {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-accent/40 px-2 py-0.5 text-[11px] font-medium text-ink">
      <FlaskConical className="size-3 text-accent" aria-hidden />
      {t.domain.demoBadge}
    </span>
  );
}
