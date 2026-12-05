import { redirect } from "next/navigation";
import { getLocale } from "@/lib/i18n/dictionaries";

export default async function LocaleHome() {
  redirect(`/${await getLocale()}/dashboard`);
}
