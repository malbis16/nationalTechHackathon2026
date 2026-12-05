"use client";

import type { LotEvent } from "@/types";
import { useI18n } from "@/lib/i18n/client";
import { formatDateTime } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";
import { Card, CardHeader } from "@/components/ui/card";

/** Actions that close or set back a lot's path: drawn with the accent color. */
const SETBACKS: readonly LotEvent["action"][] = ["proposal_rejected", "operator_rejected", "cancelled"];

/**
 * Some notes are written by the system as codes (review reasons, inspection result):
 * translate those, keep what a person typed as is.
 */
function useNoteText() {
  const { t } = useI18n();
  const reasons = t.reasons as Record<string, string>;
  const inspection = t.domain.humanInspection as Record<string, string>;
  return (event: LotEvent) => {
    if (event.action === "evaluated") {
      return event.note
        .split(", ")
        .map((code) => reasons[code] ?? code)
        .join(" · ");
    }
    if (event.action === "inspection_recorded") return inspection[event.note] ?? event.note;
    return event.note;
  };
}

/** Status history of a lot, most recent first. Every status change is recorded (see applyLotChange). */
export function LotTimeline({ events }: { events: LotEvent[] }) {
  const { locale, t } = useI18n();
  const noteText = useNoteText();
  return (
    <Card>
      <CardHeader title={t.lots.detail.history} />
      <ol className="flex flex-col gap-4 p-5">
        {events.toReversed().map((event) => (
          <li key={event.id} className="flex gap-3">
            <span
              className={cn(
                "mt-1.5 size-2 shrink-0 rounded-full",
                SETBACKS.includes(event.action) ? "bg-accent" : "bg-brand-500",
              )}
              aria-hidden
            />
            <div className="min-w-0">
              <p className="text-sm font-medium">{t.eventAction[event.action]}</p>
              <p className="text-xs text-muted">
                {formatDateTime(locale, event.createdAt)}
                {event.previousStatus !== event.newStatus &&
                  ` · ${event.previousStatus ? `${t.domain.lotStatus[event.previousStatus]} → ` : ""}${t.domain.lotStatus[event.newStatus]}`}
              </p>
              {event.note && <p className="mt-1 text-sm break-words">{noteText(event)}</p>}
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}
