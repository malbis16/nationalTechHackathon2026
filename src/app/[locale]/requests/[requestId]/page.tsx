import type { Metadata } from "next";
import { Suspense } from "react";
import { RequestDetail } from "@/components/requests/request-detail";
import { LoadingState } from "@/components/ui/async-state";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).requests.detailTitle };
}

export default async function RequestPage({ params }: PageProps<"/[locale]/requests/[requestId]">) {
  const t = await getDictionary();
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={t.requests.detailTitle} />
      <Suspense fallback={<LoadingState />}>
        {params.then(({ requestId }) => (
          <RequestDetail requestId={decodeURIComponent(requestId)} />
        ))}
      </Suspense>
    </div>
  );
}
