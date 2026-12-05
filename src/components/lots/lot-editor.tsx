"use client";

import { getServices } from "@/features/app-services";
import { isOpen } from "@/features/lots/lot-status";
import { useAsyncData } from "@/hooks/use-async-data";
import { useI18n } from "@/lib/i18n/client";
import { ErrorBanner, ErrorState, LoadingState } from "@/components/ui/async-state";
import { ServiceError } from "@/features/shared/service";
import { LotForm } from "./lot-form";

export function LotEditor({ lotId }: { lotId: string }) {
  const { t } = useI18n();
  const { state, reload } = useAsyncData(() => getServices().lots.getLot(lotId), [lotId]);

  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState error={state.error} onRetry={reload} />;
  if (!isOpen(state.data.status)) {
    return <ErrorBanner error={new ServiceError("lot_not_editable", [state.data.status])} />;
  }
  return (
    <>
      <p className="mb-4 text-sm text-muted">{t.domain.category[state.data.category]}</p>
      <LotForm mode="edit" lot={state.data} />
    </>
  );
}
