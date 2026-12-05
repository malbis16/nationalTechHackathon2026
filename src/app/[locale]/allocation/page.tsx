import type { Metadata } from "next";
import { AllocationInbox } from "@/components/allocation/allocation-inbox";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).pages.allocation.title };
}

export default async function AllocationPage() {
  const t = await getDictionary();
  return (
    <>
      <PageHeader title={t.pages.allocation.title} description={t.pages.allocation.description} />
      <AllocationInbox />
    </>
  );
}
