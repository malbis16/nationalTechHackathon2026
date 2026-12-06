/**
 * Translations of Ponte Pilas. The Spanish text is the key (the app is written in Spanish),
 * so a missing English entry falls back to Spanish instead of breaking. A test checks that
 * every text of the app has its English entry.
 *
 * Plain module: used by the client (through lang-context) and by the API routes.
 */

import { EN } from "./i18n-en";

export type Lang = "es" | "en";
export type Vars = Record<string, string | number>;

export const LANGS: { id: Lang; label: string; short: string }[] = [
  { id: "es", label: "Español", short: "ES" },
  { id: "en", label: "English", short: "EN" },
];

/** Text in the given language, with `{name}` placeholders filled in. */
export function translate(lang: Lang, text: string, vars?: Vars): string {
  const base = lang === "en" ? (EN[text] ?? text) : text;
  if (!vars) return base;
  return base.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export function hasTranslation(text: string): boolean {
  return text in EN;
}

/** Locale for numbers and dates (Bolivian Spanish, US English). */
export const LOCALE: Record<Lang, string> = { es: "es-BO", en: "en-US" };

export function isLang(value: unknown): value is Lang {
  return value === "es" || value === "en";
}
