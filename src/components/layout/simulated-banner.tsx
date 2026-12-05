"use client";

import { FlaskConical } from "lucide-react";
import { useWorkspace } from "@/hooks/use-workspace";
import { useI18n } from "@/lib/i18n/client";

/** Always-visible marker on every screen while simulated data is shown (principle 3). */
export function SimulatedBanner() {
  const { t } = useI18n();
  const { mode, setMode } = useWorkspace();
  if (mode !== "simulated") return null;
  return (
    <div
      role="note"
      className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border-l-2 border-accent bg-accent-soft px-4 py-2.5 text-sm"
    >
      <FlaskConical className="size-4 shrink-0 text-accent" aria-hidden />
      <span className="flex-1">{t.workspace.banner}</span>
      <button
        type="button"
        onClick={() => setMode("own")}
        className="text-xs font-medium text-brand-700 underline-offset-2 hover:underline"
      >
        {t.workspace.hide}
      </button>
    </div>
  );
}
