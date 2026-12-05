import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { LotList } from "@/components/lots/lot-list";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).pages.lots.title };
}

export default async function LotsPage() {
  const [t, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <>
      <PageHeader
        title={t.pages.lots.title}
        description={t.pages.lots.description}
        actions={
          <LinkButton href={`/${locale}/lots/new`}>
            <Plus className="size-4" aria-hidden />
            {t.lots.newLot}
          </LinkButton>
        }
      />
      <LotList />
    </>
  );
}
