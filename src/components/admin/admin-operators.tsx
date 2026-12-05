"use client";

import { MapPinned } from "lucide-react";
import { getServices } from "@/features/app-services";
import { isActiveRequest } from "@/features/requests/transitions";
import { useActionRunner } from "@/hooks/use-action-runner";
import { useAsyncData } from "@/hooks/use-async-data";
import { useI18n } from "@/lib/i18n/client";
import { interpolate, plural } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";
import { ErrorState, LoadingState } from "@/components/ui/async-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/demo-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { controlClasses } from "@/components/ui/field";
import { OPERATOR_AVAILABILITY, type OperatorAvailability } from "@/types";

/** Availability and activity of the demo destinations, which drive compatibility. */
export function AdminOperators() {
  const { locale, t } = useI18n();
  const o = t.admin.operators;
  const { state, reload } = useAsyncData(async () => {
    const services = getServices();
    const [operators, requests] = await Promise.all([
      services.operators.listOperators(),
      services.requests.listAllRequests(),
    ]);
    return { operators, requests };
  }, []);
  const { busy, run, feedback } = useActionRunner(reload);

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState error={state.error} onRetry={reload} />;
  const { operators, requests } = state.data;
  if (operators.length === 0) return <EmptyState icon={MapPinned} message={t.destinations.empty} />;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">{o.hint}</p>
      {feedback}
      <ul className="grid gap-3 md:grid-cols-2">
        {operators.map((operator) => {
          const active = requests.filter((r) => r.operatorId === operator.id && isActiveRequest(r.status)).length;
          const saved = interpolate(o.saved, { name: operator.name });
          const update = (changes: { availability?: OperatorAvailability; active?: boolean }) =>
            run(operator.id, () => getServices().operators.updateOperatorStatus(operator.id, changes), saved);
          const selectId = `availability-${operator.id}`;
          return (
            <li
              key={operator.id}
              className={cn(
                "flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4",
                !operator.active && "bg-canvas/70",
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{operator.name}</h3>
                {operator.isDemo && <DemoBadge />}
                {!operator.active && <Badge tone="neutral">{t.destinations.inactive}</Badge>}
              </div>
              <p className="text-xs text-muted">
                {t.domain.operatorType[operator.type]} · {plural(locale, o.activeRequests, active)}
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex min-w-44 flex-1 flex-col gap-1.5">
                  <label htmlFor={selectId} className="text-xs font-medium">
                    {o.availability}
                  </label>
                  <select
                    id={selectId}
                    value={operator.availability}
                    disabled={busy === operator.id}
                    onChange={(e) => update({ availability: e.target.value as OperatorAvailability })}
                    className={controlClasses()}
                  >
                    {OPERATOR_AVAILABILITY.map((value) => (
                      <option key={value} value={value}>
                        {t.domain.availability[value]}
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  size="md"
                  variant="secondary"
                  disabled={busy === operator.id}
                  onClick={() => update({ active: !operator.active })}
                >
                  {operator.active ? o.deactivate : o.activate}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
