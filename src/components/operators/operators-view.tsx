"use client";

import { useState } from "react";
import { Building2, Check, RotateCcw } from "lucide-react";
import { getServices } from "@/features/app-services";
import { useAsyncData } from "@/hooks/use-async-data";
import { useWorkspace } from "@/hooks/use-workspace";
import { useI18n } from "@/lib/i18n/client";
import { interpolate } from "@/lib/i18n/format";
import { ErrorBanner, ErrorState, LoadingState } from "@/components/ui/async-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { OperatorCard } from "./operator-card";

export function OperatorsView() {
  const { t } = useI18n();
  const { state, reload } = useAsyncData(() => getServices().operators.listOperators(), []);
  const { mode } = useWorkspace();

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState error={state.error} onRetry={reload} />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <p className="text-xs text-muted">{interpolate(t.operators.count, { count: state.data.length })}</p>
        {/* Reset regenerates the simulated history; it never touches the user's own data. */}
        {mode === "simulated" && <ResetDemoData onReset={reload} />}
      </div>
      {state.data.length === 0 ? (
        <EmptyState icon={Building2} message={t.operators.empty} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {state.data.map((operator) => (
            <OperatorCard key={operator.id} operator={operator} onSaved={reload} />
          ))}
        </div>
      )}
    </div>
  );
}

function ResetDemoData({ onReset }: { onReset: () => void }) {
  const { t } = useI18n();
  const r = t.operators.reset;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await getServices().operators.resetDemoData();
      setOpen(false);
      setDone(true);
      onReset();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div className="flex items-center gap-3">
        {done && (
          <span role="status" className="inline-flex items-center gap-1 text-xs text-brand-700">
            <Check className="size-3.5" aria-hidden />
            {r.done}
          </span>
        )}
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setDone(false);
            setOpen(true);
          }}
        >
          <RotateCcw className="size-3.5" aria-hidden />
          {r.button}
        </Button>
      </div>
    );
  }

  return (
    <Card className="w-full border-accent/50 sm:max-w-md">
      <div className="flex flex-col gap-3 p-4">
        <h2 className="text-sm font-semibold">{r.title}</h2>
        <p className="text-xs text-muted">{r.hint}</p>
        {error !== null && <ErrorBanner error={error} />}
        <div className="flex gap-2">
          <Button variant="danger" size="sm" onClick={confirm} disabled={busy}>
            {r.confirm}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setOpen(false)} disabled={busy}>
            {t.lots.detail.keep}
          </Button>
        </div>
      </div>
    </Card>
  );
}
