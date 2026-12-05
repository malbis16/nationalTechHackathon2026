import type { Metadata } from "next";
import { Suspense } from "react";
import { TrackingWorkspace } from "@/components/tracking/tracking-workspace";
import { LoadingState } from "@/components/ui/async-state";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).pages.tracking.title };
}

// Lot ids only exist in the browser (localStorage), so the param is read at request time.
export default function TrackingLotPage({ params }: PageProps<"/[locale]/tracking/[lotId]">) {
  return (
    <Suspense fallback={<LoadingState />}>
      {params.then(({ lotId }) => (
        <TrackingWorkspace lotId={decodeURIComponent(lotId)} />
      ))}
    </Suspense>
  );
}
