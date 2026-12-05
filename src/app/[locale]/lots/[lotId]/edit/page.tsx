import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui/async-state";
import { LotEditor } from "@/components/lots/lot-editor";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).lots.editLot };
}

export default async function EditLotPage({ params }: PageProps<"/[locale]/lots/[lotId]/edit">) {
  const t = await getDictionary();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t.lots.editLot} />
      <Suspense fallback={<LoadingState />}>
        {params.then(({ lotId }) => (
          <LotEditor lotId={decodeURIComponent(lotId)} />
        ))}
      </Suspense>
    </div>
  );
}
