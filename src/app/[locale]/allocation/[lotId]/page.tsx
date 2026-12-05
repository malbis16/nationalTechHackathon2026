import type { Metadata } from "next";
import { Suspense } from "react";
import { AllocationWorkspace } from "@/components/allocation/allocation-workspace";
import { LoadingState } from "@/components/ui/async-state";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).pages.allocation.title };
}

// Lot ids only exist in the browser (localStorage), so the param is read at request time.
export default function AllocationLotPage({ params }: PageProps<"/[locale]/allocation/[lotId]">) {
  return (
    <Suspense fallback={<LoadingState />}>
      {params.then(({ lotId }) => (
        <AllocationWorkspace lotId={decodeURIComponent(lotId)} />
      ))}
    </Suspense>
  );
}
