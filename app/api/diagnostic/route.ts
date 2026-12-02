import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { diagnosticRequests } from "@/db/schema";
import { bookingSchema, calendarBusyFor, cancelBooking, deleteBooking, findActiveBooking, insertBooking, isUniqueViolation, slotInterval, validateSlot } from "@/lib/booking";
import { config } from "@/lib/config";
import { sendBookingEmails } from "@/lib/email";
import { createEvent, deleteEvent } from "@/lib/google";
import { format, getDictionary } from "@/lib/i18n";
import { json, sameOrigin } from "@/lib/http";
import { recordEvent } from "@/lib/analytics";
import { anonymousId, logSecurity, rateLimit } from "@/lib/security";
import { isoWithOffset } from "@/lib/time";
import { slotHour } from "@/lib/booking-rules";
import { formatSlot } from "@/lib/email";

/**
 * POST /api/diagnostic — book a one-hour diagnostic session.
 * Order matters: claim the slot in the database first (unique index = no double booking),
 * confirm the calendar is free, create the calendar event, then send the emails.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    await logSecurity("origin_mismatch", "medium", request, request.headers.get("origin") ?? "");
    return json({ error: "forbidden" }, 403);
  }
  if (Number(request.headers.get("content-length") || 0) > 12_000) {
    await logSecurity("oversized", "low", request);
    return json({ error: "too_large" }, 413);
  }
  const limit = await rateLimit("book:" + (await anonymousId(request)), 6, 3600);
  if (!limit.allowed) {
    if (limit.count === 7) await logSecurity("rate_limited", "medium", request, "booking");
    return json({ error: "rate_limited" }, 429, { "Retry-After": "600" });
  }

  let body: unknown;
  try { body = await request.json(); } catch { return json({ error: "invalid" }, 400); }

  if (body && typeof body === "object" && typeof (body as { website?: unknown }).website === "string" && (body as { website: string }).website.length > 0) {
    await logSecurity("honeypot", "medium", request);
    return json({ error: "invalid" }, 400);
  }
  const parsed = bookingSchema.safeParse(body);
  if (!parsed.success) {
    await logSecurity("validation_failed", "info", request, parsed.error.issues.map((i) => i.path.join(".")).join(",").slice(0, 120));
    return json({ error: "invalid" }, 400);
  }
  const input = parsed.data;
  if (!validateSlot(input.date, input.time)) return json({ error: "bad_slot" }, 400);

  const cfg = config();
  const id = "SN-" + crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const { start, end } = slotInterval(input.date, input.time);
  const status = cfg.googleConfigured ? "confirmed" : "pending";
  const row = {
    id, name: input.name, email: input.email, company: input.company, phone: input.phone || null,
    stage: input.stage, focus: input.focus, preferredDate: input.date, preferredTime: input.time, message: input.message,
    status, createdAt: Date.now(), locale: input.locale, slotStart: start, emailStatus: "pending",
  } as const;

  // 1. Claim the slot. A unique violation means someone else holds it — unless the calendar says it was freed.
  try {
    await insertBooking(row);
  } catch (error) {
    if (!isUniqueViolation(error)) return json({ error: "unavailable" }, 503);
    let reclaimed = false;
    try {
      const existing = await findActiveBooking(input.date, input.time);
      if (cfg.googleConfigured && existing?.calendarEventId && !(await calendarBusyFor(input.date, input.time))) {
        await cancelBooking(existing.id); // the owner removed the event from the calendar
        await insertBooking(row);
        reclaimed = true;
      }
    } catch { /* fall through */ }
    if (!reclaimed) {
      await logSecurity("slot_conflict", "info", request, `${input.date} ${input.time}`);
      return json({ error: "slot_taken" }, 409);
    }
  }

  // 2 + 3. Confirm against the calendar and mark the time as booked there.
  let eventId: string | null = null;
  if (cfg.googleConfigured) {
    try {
      if (await calendarBusyFor(input.date, input.time)) {
        await deleteBooking(id);
        await logSecurity("slot_conflict", "info", request, `${input.date} ${input.time} (calendar)`);
        return json({ error: "slot_taken" }, 409);
      }
      const owner = getDictionary(cfg.ownerLocale);
      eventId = await createEvent({
        summary: format(owner.calendar.summary, { name: input.name, company: input.company }),
        description: format(owner.calendar.description, {
          ref: id, name: input.name, company: input.company, email: input.email, phone: input.phone || owner.email.owner.none,
          stage: owner.booking.stage.options[input.stage].label, focus: owner.booking.focus.options[input.focus], message: input.message,
        }),
        startIso: isoWithOffset(input.date, slotHour(input.time)),
        endIso: isoWithOffset(input.date, slotHour(input.time) + 1),
        reference: id,
      });
      await getDb().update(diagnosticRequests).set({ calendarEventId: eventId }).where(eq(diagnosticRequests.id, id));
    } catch {
      // Never promise a time that is not marked on the calendar.
      if (eventId) { try { await deleteEvent(eventId); } catch { /* ignore */ } }
      await deleteBooking(id);
      return json({ error: "unavailable" }, 503);
    }
  }

  // 4. Emails — a failure here does not undo the booking, but it is recorded for the owner to see.
  const mail = await sendBookingEmails({ id, status, input });
  const emailStatus = mail.ok ? "sent" : mail.error === "not_configured" ? "not_configured" : "failed";
  try {
    await getDb().update(diagnosticRequests).set({ emailStatus, emailError: mail.ok || mail.error === "not_configured" ? null : mail.error ?? null }).where(eq(diagnosticRequests.id, id));
  } catch { /* ignore */ }

  await recordEvent(request, { type: "booking", path: "/book-diagnostic", locale: input.locale, label: status });
  const label = formatSlot(input.locale, input.date, input.time);
  return json({ id, status, emailStatus, date: input.date, time: input.time, dateLabel: label.dateLabel, timeLabel: label.timeLabel, startsAt: start, endsAt: end }, 201);
}
