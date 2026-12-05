"use client";

import { useState } from "react";
import { Ban } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import { Button } from "./button";
import { Card } from "./card";

/**
 * Two-step destructive action that requires a reason (cancel, reject…). The reason is
 * checked here too, so the error appears next to the field instead of as a banner.
 */
export function ReasonConfirm({
  buttonLabel,
  title,
  hint,
  reasonLabel,
  confirmLabel,
  onConfirm,
  idPrefix,
}: {
  buttonLabel: string;
  title: string;
  hint?: string;
  reasonLabel: string;
  confirmLabel: string;
  onConfirm: (reason: string) => Promise<void>;
  idPrefix: string;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const fieldId = `${idPrefix}-reason`;

  if (!open) {
    return (
      <Button variant="ghost" onClick={() => setOpen(true)} className="self-start">
        <Ban className="size-4" aria-hidden />
        {buttonLabel}
      </Button>
    );
  }
  return (
    <Card className="border-accent/50">
      <div className="flex flex-col gap-3 p-5">
        <h2 className="text-sm font-semibold">{title}</h2>
        {hint && <p className="text-xs text-muted">{hint}</p>}
        <label htmlFor={fieldId} className="text-sm font-medium">
          {reasonLabel}
        </label>
        <textarea
          id={fieldId}
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (missing) setMissing(false);
          }}
          aria-invalid={missing || undefined}
          aria-describedby={missing ? `${fieldId}-error` : undefined}
          className={cn(
            "block w-full rounded-lg border bg-surface px-3 py-2 text-sm",
            missing ? "border-accent" : "border-border",
          )}
        />
        {missing && (
          <p id={`${fieldId}-error`} className="text-xs font-medium text-ink">
            {t.errors.reason_required}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="danger"
            disabled={busy}
            onClick={async () => {
              // Same rule as the service (requireReason), checked here to keep the error next to the field.
              if (!reason.trim()) {
                setMissing(true);
                document.getElementById(fieldId)?.focus();
                return;
              }
              setBusy(true);
              try {
                await onConfirm(reason);
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => setOpen(false)}>
            {t.common.keep}
          </Button>
        </div>
      </div>
    </Card>
  );
}
