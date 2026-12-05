import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { WasteView } from "@/components/waste/waste-view";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).pages.waste.title };
}

export default async function WastePage() {
  const t = await getDictionary();
  return (
    <>
      <PageHeader title={t.pages.waste.title} description={t.pages.waste.description} />
      <WasteView />
    </>
  );
}
