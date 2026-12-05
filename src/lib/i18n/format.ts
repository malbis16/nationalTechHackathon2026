import { DEFAULT_TIME_ZONE } from "@/lib/utils/dates";
import type { Locale } from "./config";

const tag = (locale: Locale) => (locale === "es" ? "es-BO" : "en-US");

export function formatKg(locale: Locale, kg: number | null | undefined): string {
  if (kg === null || kg === undefined) return "—";
  return `${new Intl.NumberFormat(tag(locale), { maximumFractionDigits: 1 }).format(kg)} kg`;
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
