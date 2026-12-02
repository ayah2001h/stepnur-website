import { env } from "cloudflare:workers";
import { anonymousId, deviceOf, isBotUserAgent } from "./security";
import { dayOf } from "./time";
import type { Locale } from "./i18n";

export type TrackType = "pageview" | "click" | "booking";

function referrerHost(referrer: string | null | undefined, ownHost: string) {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    return host === ownHost.replace(/^www\./, "") ? null : host.slice(0, 80);
  } catch {
    return null;
  }
}

export async function recordEvent(
  request: Request,
  event: { type: TrackType; path: string; label?: string | null; locale?: Locale | null; referrer?: string | null },
) {
  const db = (env as Cloudflare.Env).DB;
  if (!db) return;
  const ua = request.headers.get("user-agent");
  const bot = isBotUserAgent(ua) ? 1 : 0;
  const ts = Date.now();
  const country = request.headers.get("cf-ipcountry") || (request as Request & { cf?: { country?: string } }).cf?.country || null;
  try {
    await db
      .prepare(
        `INSERT INTO analytics_events (ts, day, type, path, label, locale, visitor, referrer, device, country, is_bot)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`,
      )
      .bind(
        ts, dayOf(ts), event.type, event.path.slice(0, 200), event.label ? event.label.slice(0, 120) : null, event.locale ?? null,
        await anonymousId(request), referrerHost(event.referrer, new URL(request.url).hostname), deviceOf(ua), country, bot,
      )
      .run();
  } catch {
    /* analytics must never break a request */
  }
}
