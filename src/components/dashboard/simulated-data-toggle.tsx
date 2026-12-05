"use client";

import { useState } from "react";
import { Database, FlaskConical } from "lucide-react";
import { useWorkspace } from "@/hooks/use-workspace";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import { ErrorBanner } from "@/components/ui/async-state";
import { Button } from "@/components/ui/button";

/** Switches between the user's own data and the simulated dataset used for presentations. */
export function SimulatedDataToggle() {
  const { t } = useI18n();
  const w = t.workspace;
  const { mode, setMode } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  if (mode === null) return <div className="h-28 animate-pulse rounded-2xl bg-surface" aria-hidden />;
  const simulated = mode === "simulated";
  const Icon = simulated ? FlaskConical : Database;

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      await setMode(simulated ? "own" : "simulated");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className={cn(
        "flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center",
        simulated ? "border-accent/50 bg-accent-soft" : "border-border bg-surface",
      )}
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl",
          simulated ? "bg-accent text-night" : "bg-brand-50 text-brand-700",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="flex-1">
        <h2 className="font-semibold">{simulated ? w.simulatedTitle : w.ownTitle}</h2>
        <p className="mt-0.5 text-sm text-muted">{simulated ? w.simulatedHint : w.ownHint}</p>
        {error !== null && (
          <div className="mt-3">
            <ErrorBanner error={error} />
          </div>
        )}
      </div>
      <Button variant={simulated ? "secondary" : "primary"} onClick={toggle} disabled={busy} aria-live="polite">
        {busy ? w.switching : simulated ? w.hide : w.show}
      </Button>
    </section>
  );
}
