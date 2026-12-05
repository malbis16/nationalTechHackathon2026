import type { Metadata } from "next";
import { TrackingInbox } from "@/components/tracking/tracking-inbox";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).pages.tracking.title };
}

export default async function TrackingPage() {
  const t = await getDictionary();
  return (
    <>
      <PageHeader title={t.pages.tracking.title} description={t.pages.tracking.description} />
      <TrackingInbox />
    </>
  );
}
