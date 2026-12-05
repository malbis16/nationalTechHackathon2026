"use client";

import { FlaskConical } from "lucide-react";
import { getServices } from "@/features/app-services";
import { useAsyncData } from "@/hooks/use-async-data";
import { useCurrentUser, useWorkspace } from "@/hooks/use-workspace";
import { useI18n } from "@/lib/i18n/client";
import { controlClasses } from "@/components/ui/field";
import { cn } from "@/lib/utils/cn";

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
      <span className="min-w-48 flex-1">{t.workspace.banner}</span>
      <HouseholdSelect />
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

/** Lets the presenter act as each demo household, to walk through every scenario. */
function HouseholdSelect() {
  const { t } = useI18n();
  const { userId, setUserId } = useCurrentUser();
  const { state } = useAsyncData(() => getServices().users.listUsers(), []);
  if (state.status !== "ready" || !userId) return null;
  return (
    <label className="flex items-center gap-2 whitespace-nowrap text-xs font-medium">
      {t.workspace.actingAs}
      <select
        value={userId}
        onChange={(event) => setUserId(event.target.value)}
        className={cn(controlClasses(), "w-auto py-1 text-xs")}
      >
        {state.data.map((user) => (
          <option key={user.id} value={user.id}>
            {user.name} · {t.domain.neighborhood[user.neighborhood]}
          </option>
        ))}
      </select>
    </label>
  );
}
