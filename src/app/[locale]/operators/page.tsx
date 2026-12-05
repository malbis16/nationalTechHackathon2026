import type { Metadata } from "next";
import { OperatorsView } from "@/components/operators/operators-view";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).pages.operators.title };
}

export default async function OperatorsPage() {
  const t = await getDictionary();
  return (
    <>
      <PageHeader title={t.pages.operators.title} description={t.pages.operators.description} />
      <OperatorsView />
    </>
  );
}
