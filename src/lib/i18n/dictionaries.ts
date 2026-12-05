import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { isLocale, type Locale } from "./config";
import type es from "./messages/es.json";

export type Dictionary = typeof es;

const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  es: () => import("./messages/es.json").then((m) => m.default),
  en: () => import("./messages/en.json").then((m) => m.default),
};

/** Resolves the current locale from the root `[locale]` segment (server only). */
export async function getLocale(): Promise<Locale> {
  const value = await rootLocale();
  if (!value || !isLocale(value)) notFound();
  return value;
}

/** Loads the dictionary for the current request's locale (server only). */
export async function getDictionary(): Promise<Dictionary> {
  return dictionaries[await getLocale()]();
}
