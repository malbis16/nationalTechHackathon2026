import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { NewWaste } from "@/components/waste/waste-editor";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).waste.newTitle };
}

export default async function NewWastePage() {
  const t = await getDictionary();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t.waste.newTitle} />
      <NewWaste />
    </div>
  );
}
