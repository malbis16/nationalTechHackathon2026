import type { Metadata } from "next";
import { LotForm } from "@/components/lots/lot-form";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).lots.registerTitle };
}

export default async function NewLotPage() {
  const t = await getDictionary();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t.lots.registerTitle} />
      <LotForm mode="create" />
    </div>
  );
}
