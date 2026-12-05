import type { Metadata } from "next";
import { Construction } from "lucide-react";
import { SimulatedDataToggle } from "@/components/dashboard/simulated-data-toggle";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).pages.dashboard.title };
}

export default async function DashboardPage() {
  const t = await getDictionary();
  return (
    <>
      <PageHeader title={t.pages.dashboard.title} description={t.pages.dashboard.description} />
      <div className="flex flex-col gap-6">
        <SimulatedDataToggle />
        <EmptyState icon={Construction} message={t.common.comingSoon} />
      </div>
    </>
  );
}
