import type { Metadata } from "next";
import { RequestsView } from "@/components/requests/requests-view";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).pages.requests.title };
}

export default async function RequestsPage() {
  const t = await getDictionary();
  return (
    <>
      <PageHeader title={t.pages.requests.title} description={t.pages.requests.description} />
      <RequestsView />
    </>
  );
}
