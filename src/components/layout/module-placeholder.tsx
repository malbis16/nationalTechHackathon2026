import { Construction } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { NavKey } from "./nav-items";

/** Temporary page body for modules not yet built (Stage 1 only). */
export async function ModulePlaceholder({ module }: { module: NavKey }) {
  const t = await getDictionary();
  const page = t.pages[module];
  return (
    <>
      <PageHeader title={page.title} description={page.description} />
      <EmptyState icon={Construction} message={t.common.comingSoon} />
    </>
  );
}
