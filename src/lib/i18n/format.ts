import { DEFAULT_TIME_ZONE } from "@/lib/utils/dates";
import type { Locale } from "./config";

const tag = (locale: Locale) => (locale === "es" ? "es-BO" : "en-US");

/**
 * A quantity with its (already translated) unit, e.g. "3 unidades" or "1,5 litros".
 * Quantities of different units are never added together, so each is shown with its own.
 */
export function formatQuantity(locale: Locale, value: number | null | undefined, unitLabel: string): string {
  if (value === null || value === undefined) return "—";
  return `${new Intl.NumberFormat(tag(locale), { maximumFractionDigits: 2 }).format(value)} ${unitLabel}`;
}

/** Date-time of an ISO timestamp, shown in Santa Cruz time. */
export function formatDateTime(locale: Locale, iso: string): string {
  return new Intl.DateTimeFormat(tag(locale), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: DEFAULT_TIME_ZONE,
  }).format(new Date(iso));
}

/** Calendar date (YYYY-MM-DD) without shifting it across time zones. */
export function formatCalendarDate(locale: Locale, isoDate: string): string {
  return new Intl.DateTimeFormat(tag(locale), { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

/** Replaces `{name}` placeholders in a dictionary string. */
export function interpolate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/** Picks the singular or plural form for a count and fills in `{count}`. */
export function plural(locale: Locale, forms: { one: string; other: string }, count: number): string {
  const form = new Intl.PluralRules(tag(locale)).select(count) === "one" ? forms.one : forms.other;
  return interpolate(form, { count });
}
