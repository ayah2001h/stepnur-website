/** All business hours are in Beirut time. Pure functions only, safe to import anywhere. */
export const TZ = "Asia/Beirut";

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const partsFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
});

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" in Beirut for an instant. */
export const dayOf = (instant: number | Date = Date.now()) => dayFormat.format(instant);

/** UTC offset of Beirut (minutes) at an instant; handles daylight saving. */
export function offsetMinutes(utcMs: number): number {
  const parts = partsFormat.formatToParts(utcMs);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60000);
}

/** UTC milliseconds for a Beirut wall-clock time. */
export function zonedToUtc(date: string, hour: number, minute = 0): number {
  const [y, m, d] = date.split("-").map(Number);
  const naive = Date.UTC(y, m - 1, d, hour, minute);
  const first = naive - offsetMinutes(naive) * 60000;
  return naive - offsetMinutes(first) * 60000;
}

/** RFC 3339 string with the Beirut offset, e.g. 2026-11-03T09:00:00+02:00 */
export function isoWithOffset(date: string, hour: number, minute = 0): string {
  const off = offsetMinutes(zonedToUtc(date, hour, minute));
  const sign = off >= 0 ? "+" : "-";
  const abs = Math.abs(off);
  return `${date}T${pad(hour)}:${pad(minute)}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Monday of the week containing the date. */
export function mondayOf(date: string): string {
  const wd = weekdayOf(date);
  return addDays(date, wd === 0 ? -6 : 1 - wd);
}

export const monthOf = (date: string) => date.slice(0, 7);

/** "2026-11-03 14:05" in Beirut */
export function formatBeirut(ms: number): string {
  const p = partsFormat.formatToParts(ms);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${g("year")}-${g("month")}-${g("day")} ${g("hour")}:${g("minute")}`;
}
