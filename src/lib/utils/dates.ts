/** Default business time zone for the MVP (Santa Cruz de la Sierra, UTC-4). */
export const DEFAULT_TIME_ZONE = "America/La_Paz";

/** Calendar date (YYYY-MM-DD) of `now` in the given time zone. */
export function toIsoDate(now: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Whole days from `fromIsoDate` to `toIsoDate` (negative when `to` is earlier). */
export function daysBetween(fromIsoDate: string, toIsoDate: string): number {
  const from = Date.parse(`${fromIsoDate}T00:00:00Z`);
  const to = Date.parse(`${toIsoDate}T00:00:00Z`);
  return Math.round((to - from) / 86_400_000);
}
