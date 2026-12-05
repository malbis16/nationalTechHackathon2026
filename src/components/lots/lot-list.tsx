"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Inbox, MapPin, Plus, Search } from "lucide-react";
import { getServices } from "@/features/app-services";
import { useAsyncData } from "@/hooks/use-async-data";
import { useI18n } from "@/lib/i18n/client";
import { formatDateTime, formatKg, interpolate } from "@/lib/i18n/format";
import { Button, LinkButton } from "@/components/ui/button";
import { ShowSimulatedDataButton } from "@/components/ui/show-simulated-data-button";
import { ErrorState, LoadingState } from "@/components/ui/async-state";
import { EmptyState } from "@/components/ui/empty-state";
import { controlClasses } from "@/components/ui/field";
import { LOT_STATUSES, LOT_TYPES, type Lot, type LotStatus, type LotType } from "@/types";
import { DemoBadge, LotStatusBadge } from "./lot-badges";

type Filters = { query: string; status: LotStatus | ""; type: LotType | "" };
const NO_FILTERS: Filters = { query: "", status: "", type: "" };

function matches(lot: Lot, { query, status, type }: Filters) {
  if (status && lot.status !== status) return false;
  if (type && lot.type !== type) return false;
  const q = query.trim().toLowerCase();
  return !q || `${lot.description} ${lot.location.address}`.toLowerCase().includes(q);
}

export function LotList() {
  const { locale, t } = useI18n();
  const router = useRouter();
  const { state, reload } = useAsyncData(() => getServices().lots.listLots(), []);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);

  const lots = useMemo(
    () => (state.status === "ready" ? state.data.filter((lot) => matches(lot, filters)) : []),
    [state, filters],
  );

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState error={state.error} onRetry={reload} />;
  if (state.data.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        message={t.lots.list.empty}
        actions={
          <>
            <LinkButton href={`/${locale}/lots/new`}>
              <Plus className="size-4" aria-hidden />
              {t.lots.newLot}
            </LinkButton>
            <ShowSimulatedDataButton />
          </>
        }
      />
    );
  }

  const href = (lot: Lot) => `/${locale}/lots/${lot.id}`;
  const filtered = Boolean(filters.query || filters.status || filters.type);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            aria-label={t.common.search}
            placeholder={t.lots.list.searchPlaceholder}
            value={filters.query}
            onChange={(e) => setFilters({ ...filters, query: e.target.value })}
            className={`${controlClasses()} pl-9`}
          />
        </div>
        <select
          aria-label={t.lots.list.statusFilter}
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value as Filters["status"] })}
          className={controlClasses()}
        >
          <option value="">{`${t.lots.list.statusFilter}: ${t.common.all}`}</option>
          {LOT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t.domain.lotStatus[status]}
            </option>
          ))}
        </select>
        <select
          aria-label={t.lots.list.typeFilter}
          value={filters.type}
          onChange={(e) => setFilters({ ...filters, type: e.target.value as Filters["type"] })}
          className={controlClasses()}
        >
          <option value="">{`${t.lots.list.typeFilter}: ${t.common.all}`}</option>
          {LOT_TYPES.map((type) => (
            <option key={type} value={type}>
              {t.domain.lotType[type]}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between text-xs text-muted">
        <span aria-live="polite">{interpolate(t.lots.list.count, { count: lots.length })}</span>
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => setFilters(NO_FILTERS)}>
            {t.common.clearFilters}
          </Button>
        )}
      </div>

      {lots.length === 0 ? (
        <EmptyState icon={Search} message={t.lots.list.noResults} />
      ) : (
        <>
          {/* Desktop: table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-border bg-surface lg:block">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-canvas/60 text-left text-xs text-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">{t.lots.list.columns.lot}</th>
                  <th className="px-4 py-3 text-right font-medium whitespace-nowrap">{t.lots.list.columns.quantity}</th>
                  <th className="px-4 py-3 font-medium">{t.lots.list.columns.zone}</th>
                  <th className="px-4 py-3 font-medium">{t.lots.list.columns.status}</th>
                  <th className="hidden px-4 py-3 font-medium xl:table-cell">{t.lots.list.columns.updated}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {lots.map((lot) => (
                  <tr
                    key={lot.id}
                    onClick={() => router.push(href(lot))}
                    className="cursor-pointer transition-colors hover:bg-canvas/60"
                  >
                    <td className="w-full max-w-0 px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Link href={href(lot)} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                          {t.domain.category[lot.category]}
                        </Link>
                        {lot.source === "demo" && <DemoBadge />}
                      </div>
                      <p className="truncate text-xs text-muted">
                        {t.domain.lotType[lot.type]} · {lot.description || lot.location.address}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">{formatKg(locale, lot.quantity)}</td>
                    <td className="px-4 py-3 text-muted">{t.domain.zone[lot.location.zone]}</td>
                    <td className="px-4 py-3">
                      <LotStatusBadge status={lot.status} />
                    </td>
                    <td className="hidden px-4 py-3 text-xs whitespace-nowrap text-muted xl:table-cell">
                      {formatDateTime(locale, lot.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: cards */}
          <ul className="grid gap-3 sm:grid-cols-2 lg:hidden">
            {lots.map((lot) => (
              <li key={lot.id}>
                <Link
                  href={href(lot)}
                  className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4 transition-colors hover:bg-canvas/60"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium">{t.domain.category[lot.category]}</p>
                      <p className="text-xs text-muted">{t.domain.lotType[lot.type]}</p>
                    </div>
                    <span className="font-semibold tabular-nums">{formatKg(locale, lot.quantity)}</span>
                  </div>
                  {lot.description && <p className="line-clamp-2 text-xs text-muted">{lot.description}</p>}
                  <div className="flex flex-wrap items-center gap-2">
                    <LotStatusBadge status={lot.status} />
                    {lot.source === "demo" && <DemoBadge />}
                    <span className="ml-auto inline-flex items-center gap-1 text-xs text-muted">
                      <MapPin className="size-3" aria-hidden />
                      {t.domain.zone[lot.location.zone]}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
