import { env } from "cloudflare:workers";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "../db";
import { diagnosticRequests } from "../db/schema";
import { FOCUS_IDS, SESSION_MINUTES, SLOT_TIMES, STAGE_IDS, bookableRange, isBookableDay, isSlotTime, isWeekday, slotHour } from "./booking-rules";
import { config } from "./config";
import { freeBusy } from "./google";
import { addDays, dayOf, monthOf, zonedToUtc } from "./time";

export const bookingSchema = z.object({
  locale: z.enum(["en", "ar"]).default("en"),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  company: z.string().trim().min(2).max(180),
  phone: z.string().trim().max(40).optional(),
  stage: z.enum(STAGE_IDS),
  focus: z.enum(FOCUS_IDS),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:00$/),
  message: z.string().trim().min(10).max(2500),
  consent: z.literal(true),
  /** honeypot: must stay empty */
  website: z.string().max(0),
});
export type BookingInput = z.infer<typeof bookingSchema>;

export const slotInterval = (date: string, time: string) => {
  const start = zonedToUtc(date, slotHour(time));
  return { start, end: start + SESSION_MINUTES * 60_000 };
};

const overlaps = (a: { start: number; end: number }, b: { start: number; end: number }) => a.start < b.end && a.end > b.start;

/** Is a specific slot taken on the calendar (only meaningful when Google is configured)? */
export async function calendarBusyFor(date: string, time: string) {
  const slot = slotInterval(date, time);
  const busy = await freeBusy(slot.start, slot.end);
  return busy.some((b) => overlaps(slot, b));
}

export type DayAvailability = { free: string[]; booked: string[] };
export type MonthAvailability = {
  timezone: "Asia/Beirut";
  calendarConnected: boolean;
  today: string;
  month: string;
  minMonth: string;
  maxMonth: string;
  days: Record<string, DayAvailability>;
};

/**
 * Availability for one month. A slot is booked if the Google Calendar shows it busy, or if our own
 * database holds an active booking that the calendar cannot vouch for (pending, or no calendar connected).
 * Throws when the calendar is configured but unreachable — we never show slots as free without checking.
 */
export async function monthAvailability(requestedMonth?: string): Promise<MonthAvailability> {
  const today = dayOf();
  const { min, max } = bookableRange(today);
  const minMonth = monthOf(min);
  const maxMonth = monthOf(max);
  let month = requestedMonth && /^\d{4}-\d{2}$/.test(requestedMonth) ? requestedMonth : minMonth;
  if (month < minMonth) month = minMonth;
  if (month > maxMonth) month = maxMonth;

  const first = `${month}-01`;
  const dates: string[] = [];
  for (let d = first; monthOf(d) === month; d = addDays(d, 1)) if (isBookableDay(d, today)) dates.push(d);

  const cfg = config();
  let busy: { start: number; end: number }[] = [];
  if (cfg.googleConfigured && dates.length) {
    busy = await freeBusy(zonedToUtc(dates[0], 0), zonedToUtc(addDays(dates[dates.length - 1], 1), 0));
  }

  const rows = dates.length
    ? await getDb()
        .select({ date: diagnosticRequests.preferredDate, time: diagnosticRequests.preferredTime, eventId: diagnosticRequests.calendarEventId })
        .from(diagnosticRequests)
        .where(and(inArray(diagnosticRequests.status, ["confirmed", "pending"]), inArray(diagnosticRequests.preferredDate, dates)))
    : [];
  const dbTaken = new Set(
    rows.filter((r) => !(cfg.googleConfigured && r.eventId)).map((r) => `${r.date}|${r.time}`),
  );

  const days: Record<string, DayAvailability> = {};
  for (const date of dates) {
    const free: string[] = [];
    const booked: string[] = [];
    for (const time of SLOT_TIMES) {
      const slot = slotInterval(date, time);
      const taken = dbTaken.has(`${date}|${time}`) || busy.some((b) => overlaps(slot, b));
      (taken ? booked : free).push(time);
    }
    days[date] = { free, booked };
  }
  return { timezone: "Asia/Beirut", calendarConnected: cfg.googleConfigured, today, month, minMonth, maxMonth, days };
}

export function validateSlot(date: string, time: string) {
  const today = dayOf();
  return isSlotTime(time) && isWeekday(date) && isBookableDay(date, today);
}

export async function insertBooking(values: typeof diagnosticRequests.$inferInsert) {
  await getDb().insert(diagnosticRequests).values(values);
}

export async function deleteBooking(id: string) {
  await getDb().delete(diagnosticRequests).where(eq(diagnosticRequests.id, id));
}

export async function findActiveBooking(date: string, time: string) {
  const rows = await getDb()
    .select()
    .from(diagnosticRequests)
    .where(and(eq(diagnosticRequests.preferredDate, date), eq(diagnosticRequests.preferredTime, time), inArray(diagnosticRequests.status, ["confirmed", "pending"])))
    .limit(1);
  return rows[0];
}

export async function cancelBooking(id: string) {
  await getDb().update(diagnosticRequests).set({ status: "cancelled" }).where(eq(diagnosticRequests.id, id));
}

export function isUniqueViolation(error: unknown) {
  const text = String((error as { message?: string; cause?: { message?: string } })?.message ?? "") + String((error as { cause?: { message?: string } })?.cause?.message ?? "");
  return /UNIQUE constraint failed/i.test(text);
}

export const hasDb = () => Boolean((env as Cloudflare.Env).DB);
