"use client";

import { useState } from "react";
import { MapPinned, SearchX } from "lucide-react";
import { getServices } from "@/features/app-services";
import { filterCatalog, type CatalogFilters } from "@/features/operators/catalog-filter";
import { useAsyncData } from "@/hooks/use-async-data";
import { useI18n } from "@/lib/i18n/client";
import { plural } from "@/lib/i18n/format";
import { ErrorState, LoadingState } from "@/components/ui/async-state";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { controlClasses } from "@/components/ui/field";
import { DELIVERY_MODES, NEIGHBORHOODS, WASTE_CATEGORIES } from "@/types";
import { OperatorCard } from "./operator-card";

export function DestinationsView() {
  const { locale, t } = useI18n();
  const d = t.destinations;
  const { state, reload } = useAsyncData(() => getServices().operators.listOperators(), []);
  const [filters, setFilters] = useState<CatalogFilters>({});

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState error={state.error} onRetry={reload} />;
  if (state.data.length === 0) return <EmptyState icon={MapPinned} message={d.empty} />;

  const visible = filterCatalog(state.data, filters);
  const filtered = Object.values(filters).some(Boolean);
  const set = <K extends keyof CatalogFilters>(key: K, value: string) =>
    setFilters((current) => ({ ...current, [key]: value || undefined }));

  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-lg border-l-2 border-accent bg-accent-soft px-4 py-3 text-sm">{d.notice}</p>

      <div className="grid gap-3 sm:grid-cols-3" role="search" aria-label={d.filtersLabel}>
        <Select id="filter-category" label={d.filterCategory} value={filters.category} onChange={(v) => set("category", v)}>
          {WASTE_CATEGORIES.map((c) => [c, t.domain.category[c]])}
        </Select>
        <Select id="filter-service" label={d.filterService} value={filters.service} onChange={(v) => set("service", v)}>
          {DELIVERY_MODES.map((m) => [m, t.domain.deliveryMode[m]])}
        </Select>
        <Select
          id="filter-neighborhood"
          label={d.filterNeighborhood}
          value={filters.neighborhood}
          onChange={(v) => set("neighborhood", v)}
        >
          {NEIGHBORHOODS.map((n) => [n, t.domain.neighborhood[n]])}
        </Select>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted" aria-live="polite">
          {plural(locale, d.count, visible.length)}
        </p>
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => setFilters({})}>
            {t.common.clearFilters}
          </Button>
        )}
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={SearchX} message={d.noMatches} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((operator) => (
            <OperatorCard key={operator.id} operator={operator} />
          ))}
        </div>
      )}
    </div>
  );
}

function Select({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string | undefined;
  onChange: (value: string) => void;
  children: [value: string, label: string][];
}) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted">
        {label}
      </label>
      <select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className={controlClasses()}>
        <option value="">{t.common.all}</option>
        {children.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>
    </div>
  );
}
