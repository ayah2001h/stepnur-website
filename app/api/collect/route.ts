import { z } from "zod";
import { recordEvent } from "@/lib/analytics";
import { json, sameOrigin } from "@/lib/http";
import { stripLocale } from "@/lib/i18n";
import { anonymousId, isBotUserAgent, logSecurity, rateLimit } from "@/lib/security";

const schema = z.object({
  type: z.enum(["pageview", "click"]),
  path: z.string().max(200).startsWith("/"),
  label: z.string().max(120).optional(),
  referrer: z.string().max(300).optional(),
});

/** Anonymous visit statistics. Real people only: the beacon is sent by the page script, bots are filtered. */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ ok: false }, 403);
  const limit = await rateLimit("collect:" + (await anonymousId(request)), 240, 60);
  if (!limit.allowed) {
    if (limit.count === 241) await logSecurity("rate_limited", "low", request, "collect");
    return json({ ok: false }, 429);
  }
  let body: unknown;
  try { body = JSON.parse(await request.text()); } catch { return json({ ok: false }, 400); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return json({ ok: false }, 400);
  if (isBotUserAgent(request.headers.get("user-agent"))) {
    await logSecurity("bot_traffic", "info", request, "collect");
  }
  const { locale, path } = stripLocale(parsed.data.path);
  await recordEvent(request, { type: parsed.data.type, path, label: parsed.data.label, locale, referrer: parsed.data.referrer });
  return json({ ok: true }, 202);
}
