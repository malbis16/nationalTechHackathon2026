import type { Metadata } from "next";
import { DestinationsView } from "@/components/operators/destinations-view";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).pages.destinations.title };
}

export default async function DestinationsPage() {
  const t = await getDictionary();
  return (
    <>
      <PageHeader title={t.pages.destinations.title} description={t.pages.destinations.description} />
      <DestinationsView />
    </>
  );
}
