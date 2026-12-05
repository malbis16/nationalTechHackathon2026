import type { Metadata } from "next";
import { AdminView } from "@/components/admin/admin-view";
import { PageHeader } from "@/components/ui/page-header";
import { getDictionary } from "@/lib/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).pages.admin.title };
}

export default async function AdminPage() {
  const t = await getDictionary();
  return (
    <>
      <PageHeader title={t.pages.admin.title} description={t.pages.admin.description} />
      <AdminView />
    </>
  );
}
