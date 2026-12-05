import type { Metadata } from "next";
import { Suspense } from "react";
import { ItemDestinations } from "@/components/matching/item-destinations";
import { LoadingState } from "@/components/ui/async-state";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).matching.title };
}

export default async function ItemDestinationsPage({ params }: PageProps<"/[locale]/waste/[itemId]/destinations">) {
  const t = await getDictionary();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t.matching.title} />
      <Suspense fallback={<LoadingState />}>
        {params.then(({ itemId }) => (
          <ItemDestinations itemId={decodeURIComponent(itemId)} />
        ))}
      </Suspense>
    </div>
  );
}
