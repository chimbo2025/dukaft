/** Time zone of the shops. Business dates are counted here, not in UTC. */
export const SHOP_TIME_ZONE = "Africa/Dar_es_Salaam";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** The shop's calendar date (`YYYY-MM-DD`) at the given moment. */
export function businessDate(now: Date = new Date(), timeZone: string = SHOP_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** True for a real calendar date written as `YYYY-MM-DD`. */
export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Adds whole days to a `YYYY-MM-DD` date. Uses calendar arithmetic, so no time zone applies. */
export function addDays(isoDate: string, days: number): string {
  if (!isIsoDate(isoDate)) throw new Error(`Not a date: ${isoDate}`);
  const [y, m, d] = isoDate.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** Short weekday name for a `YYYY-MM-DD` date, independent of the device's time zone. */
export function weekdayShort(isoDate: string, locale = "en"): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString(locale, {
    weekday: "short",
    timeZone: "UTC",
  });
}

export type BusinessDateError = "required" | "invalid" | "future";

export type BusinessDateResult =
  { ok: true; value: string } | { ok: false; error: BusinessDateError };

/** A record's business date must be a real date, and not after the shop's today. */
export function validateBusinessDate(
  value: string,
  today: string = businessDate(),
): BusinessDateResult {
  const trimmed = value.trim();
  if (!trimmed) return { ok: false, error: "required" };
  if (!isIsoDate(trimmed)) return { ok: false, error: "invalid" };
  if (trimmed > today) return { ok: false, error: "future" };
  return { ok: true, value: trimmed };
}
