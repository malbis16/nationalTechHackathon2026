"use client";

import { useState, type ReactNode } from "react";
import { Ban, CircleCheck, CircleX, Lightbulb, Star } from "lucide-react";
import type {
  BlockedDestination,
  EligibleDestination,
  LotEvaluation,
} from "@/features/allocation/evaluate";
import type { RuleExplanation } from "@/features/allocation/explanation";
import {
  SCORING_WEIGHTS,
  type ScoreBreakdown,
} from "@/features/allocation/scoring";
import { useI18n } from "@/lib/i18n/client";
import { formatKg, interpolate } from "@/lib/i18n/format";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";

const PARTS = ["compatibility", "capacity", "urgency", "logistics"] as const;

export function RoutesCard({ evaluation }: { evaluation: LotEvaluation }) {
  const { t } = useI18n();
  const r = t.allocation.routes;
  return (
    <Card>
      <CardHeader title={r.title} />
      <div className="@container p-5">
        <ul className="grid gap-4 @md:grid-cols-2">
          {Object.values(evaluation.routes).map((route) => (
            <li
              key={route.route}
              className="flex flex-col gap-2 rounded-xl border border-border p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 text-sm font-medium">
                  {t.domain.route[route.route]}
                </span>
                <Badge tone={route.open ? "info" : "warning"}>
                  {route.open ? r.open : r.closed}
                </Badge>
              </div>
              {route.blockers.length > 0 && (
                <ReasonList codes={route.blockers} kind="block" />
              )}
              {route.open && route.pending.length > 0 && (
                <div>
                  <p className="mb-1 text-xs text-muted">{r.pending}</p>
                  <ReasonList codes={route.pending} kind="pending" />
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

export function ReasonList({
  codes,
  kind,
}: {
  codes: readonly string[];
  kind: "block" | "pending" | "match";
}) {
  const { t } = useI18n();
  const reasons = t.reasons as Record<string, string>;
  const Icon =
    kind === "block" ? CircleX : kind === "pending" ? Lightbulb : CircleCheck;
  return (
    <ul className="flex flex-col gap-1">
      {codes.map((code) => (
        <li key={code} className="flex items-start gap-1.5 text-xs">
          <Icon
            className={cn(
              "mt-px size-3.5 shrink-0",
              kind === "match" ? "text-brand-600" : "text-accent",
            )}
            aria-hidden
          />
          {reasons[code] ?? code}
        </li>
      ))}
    </ul>
  );
}

export function ScoreBars({ score }: { score: ScoreBreakdown }) {
  const { t } = useI18n();
  const e = t.allocation.eligible;
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 @lg:grid-cols-4">
      {PARTS.map((part) => (
        <div key={part}>
          <dt className="flex justify-between text-[11px] text-muted">
            <span>{e.parts[part]}</span>
            <span>×{SCORING_WEIGHTS[part].toFixed(2)}</span>
          </dt>
          <dd>
            <div
              className="mt-1 h-1.5 overflow-hidden rounded-full bg-brand-50"
              aria-hidden
            >
              <div
                className="h-full rounded-full bg-brand-500"
                style={{ width: `${score[part]}%` }}
              />
            </div>
            <span className="text-xs font-medium tabular-nums">
              {Math.round(score[part])}
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function DestinationCard({
  destination,
  recommended,
  action,
}: {
  destination: EligibleDestination;
  recommended: boolean;
  action?: ReactNode;
}) {
  const { locale, t } = useI18n();
  const e = t.allocation.eligible;
  return (
    <li
      className={cn(
        "@container flex flex-col gap-3 rounded-xl border p-4",
        recommended ? "border-brand-600 bg-brand-50/60" : "border-border",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{destination.operatorName}</span>
            {recommended && (
              <Badge tone="strong">
                <Star className="size-3" aria-hidden />
                {e.recommended}
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-xs text-muted">
            {t.domain.route[destination.route]} ·{" "}
            {interpolate(e.available, {
              kg: formatKg(locale, destination.availableCapacityKg),
            })}
          </p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-semibold tabular-nums leading-none">
            {destination.score.total}
          </p>
          <p className="text-[11px] text-muted">{e.outOf}</p>
        </div>
      </div>
      <ScoreBars score={destination.score} />
      <ReasonList codes={destination.matches} kind="match" />
      {action}
    </li>
  );
}

export function BlockedCard({ blocked }: { blocked: BlockedDestination[] }) {
  const { t } = useI18n();
  const b = t.allocation.blocked;
  return (
    <Card>
      <CardHeader title={`${b.title} (${blocked.length})`} />
      {blocked.length === 0 ? (
        <p className="p-5 text-sm text-muted">{b.none}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {blocked.map((d) => (
            <li
              key={d.operatorId}
              className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:gap-6"
            >
              <div className="sm:w-48 sm:shrink-0">
                <p className="flex items-center gap-1.5 text-sm font-medium">
                  <Ban className="size-3.5 text-muted" aria-hidden />
                  {d.operatorName}
                </p>
                <p className="text-xs text-muted">{t.domain.route[d.route]}</p>
              </div>
              <ReasonList codes={d.blockers} kind="block" />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function ExplanationCard({
  explanation,
}: {
  explanation: RuleExplanation;
}) {
  const { t } = useI18n();
  const x = t.allocation.explanation;
  const reasons = t.reasons as Record<string, string>;
  const rec = explanation.recommendation;
  return (
    <Card>
      <CardHeader title={x.title} hint={x.source} />
      <div className="flex flex-col gap-4 p-5 text-sm">
        <p>{interpolate(x.summary, explanation.totals)}</p>
        {rec ? (
          <>
            <p className="font-medium">
              {interpolate(x.recommendation, {
                operator: rec.operatorName,
                route: t.domain.route[rec.route].toLowerCase(),
                score: rec.score,
              })}
            </p>
            <p className="text-muted">{x.rankedBy[rec.rankedBy]}</p>
            <Section title={x.why}>
              <ReasonList codes={rec.reasons} kind="match" />
            </Section>
          </>
        ) : (
          <p className="font-medium">{x.none}</p>
        )}
        {explanation.pending.length > 0 && (
          <Section title={x.pending}>
            <ReasonList codes={explanation.pending} kind="pending" />
          </Section>
        )}
        {explanation.review.length > 0 && (
          <Section title={x.review}>
            <ReasonList codes={explanation.review} kind="pending" />
          </Section>
        )}
        {explanation.closedRoutes.length > 0 && (
          <Section title={x.closedRoutes}>
            <ul className="flex flex-col gap-1 text-xs">
              {explanation.closedRoutes.map((route) => (
                <li key={route.route}>
                  <span className="font-medium">
                    {t.domain.route[route.route]}:
                  </span>{" "}
                  {route.blockers.map((code) => reasons[code]).join("; ")}
                </li>
              ))}
            </ul>
          </Section>
        )}
        {explanation.restrictions.length > 0 && (
          <Section title={x.restrictions}>
            <ul className="flex flex-col gap-1 text-xs">
              {explanation.restrictions.map(({ code, count }) => (
                <li key={code} className="flex justify-between gap-3">
                  <span>{reasons[code]}</span>
                  <span className="shrink-0 text-muted">
                    {interpolate(x.timesExcluded, { count })}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}
        <p className="border-t border-border pt-3 text-xs text-muted">
          {x.disclaimer}
        </p>
      </div>
    </Card>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">
        {title}
      </h3>
      {children}
    </div>
  );
}

/** Two-step confirmation with a mandatory reason, for irreversible "reject" actions. */
export function ReasonConfirm({
  buttonLabel,
  title,
  reasonLabel,
  confirmLabel,
  onConfirm,
  idPrefix,
}: {
  buttonLabel: string;
  title: string;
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
      <Button
        variant="ghost"
        onClick={() => setOpen(true)}
        className="self-start"
      >
        <Ban className="size-4" aria-hidden />
        {buttonLabel}
      </Button>
    );
  }
  return (
    <Card className="border-accent/50">
      <div className="flex flex-col gap-3 p-5">
        <h2 className="text-sm font-semibold">{title}</h2>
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
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => setOpen(false)}
          >
            {t.lots.detail.keep}
          </Button>
        </div>
      </div>
    </Card>
  );
}
