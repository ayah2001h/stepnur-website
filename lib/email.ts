import { buildIcs } from "./ics";
import { format, getDictionary, intlLocale, type Locale } from "./i18n";
import { config } from "./config";
import { sendMail } from "./google";
import { slotInterval } from "./booking";
import type { BookingInput } from "./booking";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function formatSlot(locale: Locale, date: string, time: string) {
  const l = intlLocale(locale);
  const dateLabel = new Intl.DateTimeFormat(l, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z"));
  const hour = Number(time.slice(0, 2));
  const fmt = new Intl.DateTimeFormat(l, { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
  const from = fmt.format(new Date(Date.UTC(2000, 0, 1, hour)));
  const to = fmt.format(new Date(Date.UTC(2000, 0, 1, hour + 1)));
  return { dateLabel, timeLabel: `${from} – ${to}` };
}

function layout(dir: "rtl" | "ltr", inner: string) {
  return `<!doctype html><html dir="${dir}"><body style="margin:0;background:#f4f0e8;padding:24px;font-family:Arial,Helvetica,sans-serif;color:#30382f"><div style="max-width:560px;margin:0 auto;background:#fbfaf7;border:1px solid #dedbd1;padding:32px;line-height:1.6;text-align:${dir === "rtl" ? "right" : "left"}"><div style="letter-spacing:4px;font-size:20px;margin-bottom:24px">STEPNUR</div>${inner}</div></body></html>`;
}

function table(rows: [string, string][]) {
  return `<table style="border-collapse:collapse;width:100%;margin:16px 0">${rows
    .map(([k, v]) => `<tr><td style="padding:8px 0;border-bottom:1px solid #e5e1d7;color:#947847;font-size:13px;width:38%">${esc(k)}</td><td style="padding:8px 0;border-bottom:1px solid #e5e1d7">${esc(v)}</td></tr>`)
    .join("")}</table>`;
}

export type SentBooking = { id: string; status: "confirmed" | "pending"; input: BookingInput };

/** Confirmation to the client + notification to the owner. Resolves with the outcome instead of throwing. */
export async function sendBookingEmails(booking: SentBooking): Promise<{ ok: boolean; error?: string }> {
  const cfg = config();
  if (!cfg.googleConfigured) return { ok: false, error: "not_configured" };
  const { input } = booking;
  const confirmed = booking.status === "confirmed";
  const d = getDictionary(input.locale).email.client;
  const slot = formatSlot(input.locale, input.date, input.time);
  const dir = input.locale === "ar" ? "rtl" : "ltr";
  const { start, end } = slotInterval(input.date, input.time);
  const dict = getDictionary(input.locale);
  const ics = confirmed
    ? buildIcs({ uid: booking.id, startMs: start, endMs: end, summary: dict.booking.ics.summary, description: format(dict.booking.ics.description, { ref: booking.id }) })
    : undefined;

  const rows: [string, string][] = [
    [d.labels.date, slot.dateLabel],
    [d.labels.time, slot.timeLabel],
    [d.labels.timezone, d.timezone],
    [d.labels.reference, booking.id],
  ];
  const intro = confirmed ? d.introConfirmed : d.introPending;
  const text = [format(d.greeting, { name: input.name }), "", intro, "", ...rows.map(([k, v]) => `${k}: ${v}`), "", d.next, "", d.signoff].join("\n");
  const html = layout(dir, `<p>${esc(format(d.greeting, { name: input.name }))}</p><p>${esc(intro)}</p>${table(rows)}<p>${esc(d.next)}</p><p style="white-space:pre-line">${esc(d.signoff)}</p>`);

  const errors: string[] = [];
  try {
    await sendMail({ to: input.email, subject: confirmed ? d.subjectConfirmed : d.subjectPending, text, html, ics });
  } catch (e) {
    errors.push("client: " + (e as Error).message);
  }

  // Owner notification
  try {
    const od = getDictionary(cfg.ownerLocale).email.owner;
    const dd = getDictionary(cfg.ownerLocale);
    const ownerSlot = formatSlot(cfg.ownerLocale, input.date, input.time);
    const status = confirmed ? od.statusConfirmed : od.statusPending;
    const orows: [string, string][] = [
      [od.labels.reference, booking.id],
      [od.labels.name, input.name],
      [od.labels.company, input.company],
      [od.labels.email, input.email],
      [od.labels.phone, input.phone || od.none],
      [od.labels.stage, dd.booking.stage.options[input.stage].label],
      [od.labels.focus, dd.booking.focus.options[input.focus]],
      [od.labels.when, `${ownerSlot.dateLabel}, ${ownerSlot.timeLabel}`],
      [od.labels.language, input.locale.toUpperCase()],
      [od.labels.message, input.message],
    ];
    const odir = cfg.ownerLocale === "ar" ? "rtl" : "ltr";
    await sendMail({
      to: cfg.ownerEmail,
      replyTo: input.email,
      subject: format(od.subject, { name: input.name, company: input.company }),
      text: [format(od.intro, { status }), "", ...orows.map(([k, v]) => `${k}: ${v}`)].join("\n"),
      html: layout(odir, `<p>${esc(format(od.intro, { status }))}</p>${table(orows)}`),
    });
  } catch (e) {
    errors.push("owner: " + (e as Error).message);
  }
  return errors.length ? { ok: false, error: errors.join(" | ").slice(0, 400) } : { ok: true };
}
