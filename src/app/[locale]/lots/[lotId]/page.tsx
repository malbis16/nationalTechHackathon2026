import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingState } from "@/components/ui/async-state";
import { LotDetail } from "@/components/lots/lot-detail";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).pages.lots.title };
}

// Lot ids only exist in the browser (localStorage), so the param is read at request time.
export default function LotPage({ params }: PageProps<"/[locale]/lots/[lotId]">) {
  return (
    <Suspense fallback={<LoadingState />}>
      {params.then(({ lotId }) => (
        <LotDetail lotId={decodeURIComponent(lotId)} />
      ))}
    </Suspense>
  );
}
