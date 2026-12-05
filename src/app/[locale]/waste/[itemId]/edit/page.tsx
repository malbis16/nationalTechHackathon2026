import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui/async-state";
import { PageHeader } from "@/components/ui/page-header";
import { EditWaste } from "@/components/waste/waste-editor";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).waste.editTitle };
}

export default async function EditWastePage({ params }: PageProps<"/[locale]/waste/[itemId]/edit">) {
  const t = await getDictionary();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t.waste.editTitle} />
      <Suspense fallback={<LoadingState />}>
        {params.then(({ itemId }) => (
          <EditWaste itemId={decodeURIComponent(itemId)} />
        ))}
      </Suspense>
    </div>
  );
}
