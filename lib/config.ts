import { env } from "cloudflare:workers";

const clean = (v: string | undefined) => (v ?? "").trim();

/** All runtime configuration comes from environment variables / secrets, never from source code. */
export function config() {
  const e = env as Cloudflare.Env;
  const calendarId = clean(e.GOOGLE_CALENDAR_ID);
  const google = {
    clientId: clean(e.GOOGLE_CLIENT_ID),
    clientSecret: clean(e.GOOGLE_CLIENT_SECRET),
    refreshToken: clean(e.GOOGLE_REFRESH_TOKEN),
    calendarId,
    apiBase: clean(e.GOOGLE_API_BASE) || "https://www.googleapis.com",
    oauthUrl: clean(e.GOOGLE_OAUTH_URL) || "https://oauth2.googleapis.com/token",
  };
  return {
    siteUrl: clean(e.SITE_URL).replace(/\/$/, ""),
    cookieDomain: clean(e.COOKIE_DOMAIN).replace(/^\./, "").toLowerCase(),
    adminPassword: clean(e.ADMIN_PASSWORD),
    sessionSecret: clean(e.SESSION_SECRET),
    google,
    googleConfigured: Boolean(google.clientId && google.clientSecret && google.refreshToken && google.calendarId),
    ownerEmail: clean(e.OWNER_EMAIL) || calendarId,
    ownerLocale: clean(e.OWNER_LOCALE) === "ar" ? ("ar" as const) : ("en" as const),
    mailFromName: clean(e.MAIL_FROM_NAME) || "STEPNUR",
  };
}
