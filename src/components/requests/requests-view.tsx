"use client";

import Link from "next/link";
import { ChevronRight, ClipboardList, Plus, Truck, Warehouse } from "lucide-react";
import { getServices } from "@/features/app-services";
import { isActiveRequest } from "@/features/requests/transitions";
import { useAsyncData } from "@/hooks/use-async-data";
import { useCurrentUser } from "@/hooks/use-workspace";
import { useI18n } from "@/lib/i18n/client";
import { formatDateTime, interpolate, plural } from "@/lib/i18n/format";
import { ErrorState, LoadingState } from "@/components/ui/async-state";
import { LinkButton } from "@/components/ui/button";
import { DemoBadge } from "@/components/ui/demo-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ShowSimulatedDataButton } from "@/components/ui/show-simulated-data-button";
import type { CollectionRequest, Operator, WasteItem } from "@/types";
import { RequestStatusBadge, useNextStep } from "./request-labels";

/** The acting household's requests: in progress first, then finished ones. */
export function RequestsView() {
  const { locale, t } = useI18n();
  const r = t.requests;
  const { userId } = useCurrentUser();
  const { state, reload } = useAsyncData(async () => {
    if (!userId) return null;
    const services = getServices();
    const [requests, items, operators] = await Promise.all([
      services.requests.listRequests(userId),
      services.waste.listWasteItems(userId),
      services.operators.listOperators(),
    ]);
    return { requests, items, operators };
  }, [userId]);

  if (state.status === "loading" || (state.status === "ready" && !state.data)) return <LoadingState />;
  if (state.status === "error") return <ErrorState error={state.error} onRetry={reload} />;
  const { requests, items, operators } = state.data!;

  const newButton = (
    <LinkButton href={`/${locale}/requests/new`}>
      <Plus className="size-4" aria-hidden />
      {r.new}
    </LinkButton>
  );
  if (requests.length === 0) {
    return (
      <EmptyState
        icon={ClipboardList}
        message={r.empty}
        actions={
          <>
            {newButton}
            <ShowSimulatedDataButton />
          </>
        }
      />
    );
  }

  const active = requests.filter((request) => isActiveRequest(request.status));
  const closed = requests.filter((request) => !isActiveRequest(request.status));
  const card = (request: CollectionRequest) => (
    <RequestCard
      key={request.id}
      request={request}
      items={items.filter((i) => request.wasteItemIds.includes(i.id))}
      operator={operators.find((op) => op.id === request.operatorId)}
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">{plural(locale, r.count, requests.length)}</p>
        {newButton}
      </div>
      {active.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">{r.active}</h2>
          {active.map(card)}
        </section>
      )}
      {closed.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">{r.closed}</h2>
          {closed.map(card)}
        </section>
      )}
    </div>
  );
}

function RequestCard({ request, items, operator }: { request: CollectionRequest; items: WasteItem[]; operator?: Operator }) {
  const { locale, t } = useI18n();
  const r = t.requests;
  const nextStep = useNextStep();
  const ModeIcon = request.requestType === "pickup" ? Truck : Warehouse;
  return (
    <Link
      href={`/${locale}/requests/${encodeURIComponent(request.id)}`}
      className="group flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-brand-600/50"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
        <ModeIcon className="size-5" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold">{operator?.name ?? r.detail.noDestination}</p>
          {operator?.isDemo && <DemoBadge />}
          <RequestStatusBadge status={request.status} />
        </div>
        <p className="truncate text-xs text-muted">
          {t.domain.deliveryMode[request.requestType]} · {plural(locale, r.items, request.wasteItemIds.length)}
          {items.length > 0 && `: ${items.map((i) => i.name).join(", ")}`}
        </p>
        <p className="text-sm">{nextStep(request)}</p>
        <p className="text-[11px] text-muted">{interpolate(r.sentOn, { date: formatDateTime(locale, request.createdAt) })}</p>
      </div>
      <ChevronRight className="size-4 shrink-0 text-muted group-hover:text-ink" aria-hidden />
    </Link>
  );
}
