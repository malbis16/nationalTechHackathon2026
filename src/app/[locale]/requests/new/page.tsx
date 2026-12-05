import type { Metadata } from "next";
import { Suspense } from "react";
import { NewRequest } from "@/components/requests/new-request";
import { LoadingState } from "@/components/ui/async-state";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).requests.newTitle };
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function NewRequestPage({ searchParams }: PageProps<"/[locale]/requests/new">) {
  const t = await getDictionary();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t.requests.newTitle} />
      <Suspense fallback={<LoadingState />}>
        {searchParams.then((sp) => (
          <NewRequest
            prefill={{
              items: one(sp.items),
              mode: one(sp.mode),
              neighborhood: one(sp.neighborhood),
              operator: one(sp.operator),
            }}
          />
        ))}
      </Suspense>
    </div>
  );
}
