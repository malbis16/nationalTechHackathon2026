"use client";

import { Lock } from "lucide-react";
import { getServices } from "@/features/app-services";
import { useAsyncData } from "@/hooks/use-async-data";
import { useCurrentUser } from "@/hooks/use-workspace";
import { useI18n } from "@/lib/i18n/client";
import { ErrorState, LoadingState } from "@/components/ui/async-state";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { WasteForm } from "./waste-form";

/** New item for the acting household, starting from its neighborhood. */
export function NewWaste() {
  const { userId } = useCurrentUser();
  const { state, reload } = useAsyncData(() => getServices().users.listUsers(), []);
  if (state.status === "error") return <ErrorState error={state.error} onRetry={reload} />;
  const household = state.status === "ready" ? state.data.find((user) => user.id === userId) : undefined;
  if (!household) return <LoadingState />;
  // Remount when the presenter switches household, so the defaults follow it.
  return (
    <WasteForm key={household.id} mode="create" userId={household.id} householdNeighborhood={household.neighborhood} />
  );
}

export function EditWaste({ itemId }: { itemId: string }) {
  const { locale, t } = useI18n();
  const { state, reload } = useAsyncData(() => getServices().waste.getWasteItem(itemId), [itemId]);
  if (state.status === "loading") return <LoadingState />;
  if (state.status === "error") return <ErrorState error={state.error} onRetry={reload} />;
  if (state.data.status !== "available") {
    return (
      <EmptyState
        icon={Lock}
        message={t.errors.item_not_editable}
        actions={
          <LinkButton variant="secondary" href={`/${locale}/waste`}>
            {t.waste.backToList}
          </LinkButton>
        }
      />
    );
  }
  return <WasteForm key={state.data.updatedAt} mode="edit" item={state.data} />;
}
