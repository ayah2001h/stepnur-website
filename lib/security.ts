import { env } from "cloudflare:workers";
import { config } from "./config";
import { dayOf } from "./time";

export type Severity = "high" | "medium" | "low" | "info";
export type SecurityEventType =
  | "rate_limited" | "honeypot" | "origin_mismatch" | "validation_failed" | "suspicious_path"
  | "admin_login_failed" | "admin_login_ok" | "slot_conflict" | "bot_traffic" | "oversized";

const encoder = new TextEncoder();

export async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hmacHex(secret: string, text: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(text));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function clientIp(request: Request) {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}

/** Anonymous per-day visitor code. The raw IP is never stored; the code changes every day. */
export async function anonymousId(request: Request) {
  const { sessionSecret } = config();
  const salt = (sessionSecret || "stepnur-dev-salt") + ":" + dayOf();
  const ua = request.headers.get("user-agent") || "";
  return (await sha256Hex(`${salt}|${clientIp(request)}|${ua}`)).slice(0, 20);
}

const botPattern =
  /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|monitor|uptime|pingdom|headless|phantomjs|puppeteer|playwright|selenium|lighthouse|python-requests|curl\/|wget|httpclient|okhttp|go-http|java\/|libwww|scrapy|axios|node-fetch|postman|insomnia/i;
export function isBotUserAgent(ua: string | null) {
  return !ua || ua.length < 12 || botPattern.test(ua);
}

export function deviceOf(ua: string | null) {
  const s = ua || "";
  if (/ipad|tablet/i.test(s)) return "tablet";
  if (/mobi|android|iphone/i.test(s)) return "mobile";
  return "desktop";
}

const suspiciousPath =
  /(\.env|\.git|wp-admin|wp-login|wp-content|xmlrpc|phpmyadmin|\.php$|cgi-bin|\.aws|\.ds_store|\.sql|\.bak|\.zip$|\.tar|id_rsa|config\.(json|yml|yaml|php)|actuator|server-status|boaform|vendor\/phpunit|\/etc\/passwd)/i;
export const isSuspiciousPath = (path: string) => suspiciousPath.test(path);

/** Fixed-window rate limiter backed by D1. Fails open if the database is unavailable. */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<{ allowed: boolean; count: number }> {
  const db = (env as Cloudflare.Env).DB;
  if (!db) return { allowed: true, count: 0 };
  const now = Math.floor(Date.now() / 1000);
  try {
    const row = await db
      .prepare(
        `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
         ON CONFLICT(key) DO UPDATE SET
           count = CASE WHEN window_start <= ?3 THEN 1 ELSE count + 1 END,
           window_start = CASE WHEN window_start <= ?3 THEN ?2 ELSE window_start END
         RETURNING count`,
      )
      .bind(key, now, now - windowSeconds)
      .first<{ count: number }>();
    const count = row?.count ?? 1;
    return { allowed: count <= limit, count };
  } catch {
    return { allowed: true, count: 0 };
  }
}

export async function logSecurity(type: SecurityEventType, severity: Severity, request?: Request, detail?: string) {
  const db = (env as Cloudflare.Env).DB;
  if (!db) return;
  try {
    const who = request ? await anonymousId(request) : null;
    const path = request ? new URL(request.url).pathname : null;
    await db
      .prepare(`INSERT INTO security_events (ts, type, severity, actor, path, detail) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`)
      .bind(Date.now(), type, severity, who, path, detail ? detail.slice(0, 300) : null)
      .run();
  } catch {
    /* never let logging break a request */
  }
}

/** Headers added to every response by the worker. */
export function securityHeaders(isHttps: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Security-Policy": [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
    ].join("; "),
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    "Cross-Origin-Opener-Policy": "same-origin",
  };
  if (isHttps) headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
  return headers;
}
