import { config } from "./config";
import { ADMIN_COOKIE, readCookie } from "./cookies";
import { hmacHex, sha256Hex, timingSafeEqual } from "./security";

export const ADMIN_SESSION_SECONDS = 8 * 3600;

/** Monitoring is disabled unless a password AND a signing secret are configured. */
export const adminEnabled = () => {
  const { adminPassword, sessionSecret } = config();
  return adminPassword.length > 0 && sessionSecret.length >= 16;
};

export async function checkPassword(candidate: string) {
  const { adminPassword } = config();
  if (!adminPassword) return false;
  const [a, b] = await Promise.all([sha256Hex(candidate), sha256Hex(adminPassword)]);
  return timingSafeEqual(a, b);
}

export async function createSessionToken() {
  const { sessionSecret } = config();
  const expires = Math.floor(Date.now() / 1000) + ADMIN_SESSION_SECONDS;
  return `${expires}.${await hmacHex(sessionSecret, "admin:" + expires)}`;
}

export async function verifySessionToken(token: string | null) {
  if (!token || !adminEnabled()) return false;
  const [expires, sig] = token.split(".");
  if (!expires || !sig || Number(expires) < Date.now() / 1000) return false;
  const expected = await hmacHex(config().sessionSecret, "admin:" + expires);
  return timingSafeEqual(sig, expected);
}

export async function isAdminRequest(cookieHeader: string | null) {
  return verifySessionToken(readCookie(cookieHeader, ADMIN_COOKIE));
}
