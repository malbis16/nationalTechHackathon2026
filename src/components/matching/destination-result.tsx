"use client";

import type { ReactNode } from "react";
import { CircleCheck, CircleHelp, CircleX, Clock, MapPin } from "lucide-react";
import { outcomeOf, type Check, type CheckOutcome } from "@/features/matching/checks";
import type { CompatibilityLevel, Evaluation } from "@/features/matching/evaluate";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { DemoBadge } from "@/components/ui/demo-badge";

export const LEVEL_TONE: Record<CompatibilityLevel, BadgeTone> = {
  compatible: "strong",
  needs_confirmation: "warning",
  not_compatible: "neutral",
};

const OUTCOME_ORDER: CheckOutcome[] = ["fail", "pending", "pass"];
const OUTCOME_ICON = { pass: CircleCheck, pending: CircleHelp, fail: CircleX } as const;

/** One destination and the rule-by-rule reasons behind its level. */
export function DestinationResult({ evaluation, action }: { evaluation: Evaluation; action?: ReactNode }) {
  const { t } = useI18n();
  const m = t.matching;
  const { operator, level, checks } = evaluation;
  const sorted = checks.toSorted((a, b) => OUTCOME_ORDER.indexOf(outcomeOf(a)) - OUTCOME_ORDER.indexOf(outcomeOf(b)));
  const outcomeLabel = { pass: m.met, pending: m.pending, fail: m.failed };

  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-surface p-4",
        level === "compatible" ? "border-brand-600/50" : "border-border",
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{operator.name}</h3>
            {operator.isDemo && <DemoBadge />}
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
            <span>{t.domain.operatorType[operator.type]}</span>
            {operator.neighborhood && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-3" aria-hidden />
                {t.domain.neighborhood[operator.neighborhood]}
              </span>
            )}
            {operator.schedule && (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3" aria-hidden />
                {operator.schedule}
              </span>
            )}
          </p>
        </div>
        <Badge tone={LEVEL_TONE[level]}>{m.level[level]}</Badge>
      </header>

      <ul className="grid gap-1 text-xs sm:grid-cols-2">
        {sorted.map((check) => (
          <CheckLine key={`${check.code}-${check.itemId ?? ""}`} check={check} label={outcomeLabel[outcomeOf(check)]} />
        ))}
      </ul>

      {operator.receptionConditions && level !== "not_compatible" && (
        <p className="rounded-lg bg-canvas px-3 py-2 text-xs">
          <span className="font-medium">{t.destinations.conditions}: </span>
          {operator.receptionConditions}
        </p>
      )}
      {action && <div className="flex justify-end">{action}</div>}
    </article>
  );
}

function CheckLine({ check, label }: { check: Check; label: string }) {
  const { t } = useI18n();
  const outcome = outcomeOf(check);
  const Icon = OUTCOME_ICON[outcome];
  return (
    <li className={cn("flex items-start gap-1.5", outcome === "fail" && "font-medium")}>
      <Icon
        className={cn(
          "mt-px size-3.5 shrink-0",
          outcome === "pass" && "text-brand-600",
          outcome === "pending" && "text-accent",
          outcome === "fail" && "text-ink",
        )}
        aria-hidden
      />
      <span>
        <span className="sr-only">{label}: </span>
        {t.reasons[check.code]}
      </span>
    </li>
  );
}
