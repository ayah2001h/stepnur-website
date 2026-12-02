import { adminEnabled, ADMIN_SESSION_SECONDS, checkPassword, createSessionToken } from "@/lib/admin-auth";
import { ADMIN_COOKIE, serializeCookie } from "@/lib/cookies";
import { json, sameOrigin } from "@/lib/http";
import { anonymousId, logSecurity, rateLimit } from "@/lib/security";

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    await logSecurity("origin_mismatch", "medium", request, "admin login");
    return json({ error: "forbidden" }, 403);
  }
  if (!adminEnabled()) return json({ error: "not_configured" }, 503);
  const limit = await rateLimit("login:" + (await anonymousId(request)), 5, 900);
  if (!limit.allowed) {
    await logSecurity("rate_limited", "high", request, "admin login");
    return json({ error: "locked" }, 429, { "Retry-After": "900" });
  }
  let password = "";
  try { password = String(((await request.json()) as { password?: unknown }).password ?? ""); } catch { /* empty */ }
  if (!(await checkPassword(password))) {
    await logSecurity("admin_login_failed", "medium", request);
    return json({ error: "invalid" }, 401);
  }
  await logSecurity("admin_login_ok", "info", request);
  const cookie = serializeCookie(request, ADMIN_COOKIE, await createSessionToken(), { httpOnly: true, sameSite: "Strict", maxAge: ADMIN_SESSION_SECONDS });
  return json({ ok: true }, 200, { "Set-Cookie": cookie });
}
