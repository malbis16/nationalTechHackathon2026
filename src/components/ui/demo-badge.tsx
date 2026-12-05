"use client";

import { FlaskConical } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";

/** Marks fictitious data so it is never mistaken for real entities or results. */
export function DemoBadge() {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-accent/40 px-2 py-0.5 text-[11px] font-medium text-ink">
      <FlaskConical className="size-3 text-accent" aria-hidden />
      {t.domain.demoBadge}
    </span>
  );
}
