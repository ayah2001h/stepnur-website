import { config } from "./config";

export const LANG_COOKIE = "sn_lang";
export const ADMIN_COOKIE = "sn_admin";

type CookieOptions = { maxAge?: number; httpOnly?: boolean; sameSite?: "Lax" | "Strict" | "None" };

const validDomain = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

/**
 * Build a Set-Cookie header. The Domain attribute comes from COOKIE_DOMAIN and is only applied when the
 * request host really belongs to that domain (so local development keeps working with host-only cookies).
 */
export function serializeCookie(request: Request, name: string, value: string, options: CookieOptions = {}) {
  const url = new URL(request.url);
  const { cookieDomain } = config();
  const secure = url.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/"];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${Math.floor(options.maxAge)}`);
  if (cookieDomain && validDomain.test(cookieDomain)) {
    const host = url.hostname.toLowerCase();
    if (host === cookieDomain || host.endsWith("." + cookieDomain)) parts.push(`Domain=${cookieDomain}`);
  }
  if (options.httpOnly) parts.push("HttpOnly");
  if (secure) parts.push("Secure");
  parts.push(`SameSite=${options.sameSite ?? "Lax"}`);
  return parts.join("; ");
}

export function clearCookie(request: Request, name: string) {
  return serializeCookie(request, name, "", { maxAge: 0 });
}

export function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const piece of header.split(";")) {
    const index = piece.indexOf("=");
    if (index < 0) continue;
    if (piece.slice(0, index).trim() === name) {
      try { return decodeURIComponent(piece.slice(index + 1).trim()); } catch { return null; }
    }
  }
  return null;
}
