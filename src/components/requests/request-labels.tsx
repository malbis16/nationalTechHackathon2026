"use client";

import { useI18n } from "@/lib/i18n/client";
import { formatDateTime, interpolate } from "@/lib/i18n/format";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import type { CollectionRequest, RequestStatus } from "@/types";

export const STATUS_TONE: Record<RequestStatus, BadgeTone> = {
  draft: "neutral",
  pending: "warning",
  under_review: "info",
  accepted: "brand",
  scheduled: "strong",
  completed: "dark",
  rejected: "neutral",
  cancelled: "neutral",
};

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  const { t } = useI18n();
  return <Badge tone={STATUS_TONE[status]}>{t.domain.requestStatus[status]}</Badge>;
}

/** What happens next, in plain words, for the citizen. */
export function useNextStep() {
  const { locale, t } = useI18n();
  return (request: Pick<CollectionRequest, "status" | "scheduledFor">) =>
    request.status === "scheduled" && request.scheduledFor
      ? interpolate(t.requests.next.scheduled, { date: formatDateTime(locale, request.scheduledFor) })
      : t.requests.next[request.status];
}
