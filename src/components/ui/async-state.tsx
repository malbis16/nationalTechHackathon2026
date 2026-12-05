"use client";

import { CircleAlert, LoaderCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { describeError } from "@/lib/i18n/errors";
import { Button } from "./button";

export function LoadingState() {
  const { t } = useI18n();
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-muted">
      <LoaderCircle className="size-4 animate-spin" aria-hidden />
      {t.common.loading}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useI18n();
  const { message } = describeError(t, error);
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-16 text-center">
      <CircleAlert className="size-6 text-accent" aria-hidden />
      <p className="text-sm">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {t.common.retry}
        </Button>
      )}
    </div>
  );
}

/** Inline error banner for failed actions (form submits, confirmations…). */
export function ErrorBanner({ error }: { error: unknown }) {
  const { t } = useI18n();
  const { message, details } = describeError(t, error);
  return (
    <div role="alert" className="rounded-lg border-l-2 border-accent bg-accent-soft px-4 py-3 text-sm">
      <p className="font-medium">{message}</p>
      {details.length > 0 && (
        <ul className="mt-1 list-disc pl-5 text-xs">
          {details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
