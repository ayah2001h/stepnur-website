import { config } from "./config";

/**
 * Minimal Google REST client (plain HTTPS, works on any host). Uses one OAuth refresh token for the
 * STEPNUR mailbox, with the scopes calendar.events and gmail.send.
 */
let cached: { token: string; scope: string; expires: number } | null = null;

export class GoogleError extends Error {
  constructor(message: string, readonly status = 0) {
    super(message);
  }
}

export async function accessToken(): Promise<{ token: string; scope: string }> {
  const { google } = config();
  if (cached && cached.expires > Date.now() + 60_000) return cached;
  const response = await fetch(google.oauthUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: google.clientId,
      client_secret: google.clientSecret,
      refresh_token: google.refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const data = (await response.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; scope?: string; error?: string; error_description?: string };
  if (!response.ok || !data.access_token) {
    cached = null;
    throw new GoogleError(`token: ${data.error ?? response.status}${data.error_description ? " – " + data.error_description : ""}`, response.status);
  }
  cached = { token: data.access_token, scope: data.scope ?? "", expires: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return cached;
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { google } = config();
  const { token } = await accessToken();
  const response = await fetch(google.apiBase + path, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  if (response.status === 204) return undefined as T;
  const data = (await response.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!response.ok) {
    if (response.status === 401) cached = null;
    throw new GoogleError(`api ${response.status}: ${(data as { error?: { message?: string } }).error?.message ?? "request failed"}`, response.status);
  }
  return data;
}

/** Busy intervals (UTC ms) on the STEPNUR calendar between two instants. */
export async function freeBusy(fromMs: number, toMs: number): Promise<{ start: number; end: number }[]> {
  const { google } = config();
  const params = new URLSearchParams({
    timeMin: new Date(fromMs).toISOString(),
    timeMax: new Date(toMs).toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "2500",
  });
  const data = await api<{ items?: { start?: { dateTime?: string }; end?: { dateTime?: string }; status?: string; transparency?: string }[] }>(
    `/calendar/v3/calendars/${encodeURIComponent(google.calendarId)}/events?${params}`,
    {},
  );
  return (data.items ?? [])
    .filter((e) => e.status !== "cancelled" && e.transparency !== "transparent" && e.start?.dateTime && e.end?.dateTime)
    .map((e) => ({ start: Date.parse(e.start!.dateTime!), end: Date.parse(e.end!.dateTime!) }));
}

export async function createEvent(event: { summary: string; description: string; startIso: string; endIso: string; reference: string }): Promise<string> {
  const { google } = config();
  const created = await api<{ id: string }>(`/calendar/v3/calendars/${encodeURIComponent(google.calendarId)}/events`, {
    method: "POST",
    body: JSON.stringify({
      summary: event.summary,
      description: event.description,
      start: { dateTime: event.startIso, timeZone: "Asia/Beirut" },
      end: { dateTime: event.endIso, timeZone: "Asia/Beirut" },
      transparency: "opaque",
      colorId: "11",
      extendedProperties: { private: { stepnurReference: event.reference } },
      reminders: { useDefault: true },
    }),
  });
  return created.id;
}

export async function deleteEvent(id: string) {
  const { google } = config();
  await api(`/calendar/v3/calendars/${encodeURIComponent(google.calendarId)}/events/${encodeURIComponent(id)}`, { method: "DELETE" });
}

const utf8Base64 = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};
const wrap76 = (b64: string) => b64.replace(/(.{76})/g, "$1\r\n");
const headerSafe = (value: string) => value.replace(/[\r\n]+/g, " ").trim();
const encodeHeader = (value: string) => (/^[\x20-\x7e]*$/.test(value) ? headerSafe(value) : `=?UTF-8?B?${utf8Base64(headerSafe(value))}?=`);

export type Mail = { to: string; subject: string; text: string; html: string; replyTo?: string; ics?: string };

/** Build a MIME message (text + html alternatives, optional calendar attachment). */
export function buildMime(from: { name: string; email: string }, mail: Mail) {
  const mixed = "stepnur-mixed-" + crypto.randomUUID();
  const alt = "stepnur-alt-" + crypto.randomUUID();
  const lines = [
    `From: ${encodeHeader(from.name)} <${headerSafe(from.email)}>`,
    `To: ${headerSafe(mail.to)}`,
    ...(mail.replyTo ? [`Reply-To: ${headerSafe(mail.replyTo)}`] : []),
    `Subject: ${encodeHeader(mail.subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${mixed}"`,
    "",
    `--${mixed}`,
    `Content-Type: multipart/alternative; boundary="${alt}"`,
    "",
    `--${alt}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(utf8Base64(mail.text)),
    `--${alt}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrap76(utf8Base64(mail.html)),
    `--${alt}--`,
  ];
  if (mail.ics) {
    lines.push(
      `--${mixed}`,
      'Content-Type: text/calendar; charset="UTF-8"; method=PUBLISH; name="stepnur-session.ics"',
      'Content-Disposition: attachment; filename="stepnur-session.ics"',
      "Content-Transfer-Encoding: base64",
      "",
      wrap76(utf8Base64(mail.ics)),
    );
  }
  lines.push(`--${mixed}--`, "");
  return lines.join("\r\n");
}

export async function sendMail(mail: Mail) {
  const { google, mailFromName } = config();
  const raw = utf8Base64(buildMime({ name: mailFromName, email: google.calendarId }, mail)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  await api("/gmail/v1/users/me/messages/send", { method: "POST", body: JSON.stringify({ raw }) });
}
