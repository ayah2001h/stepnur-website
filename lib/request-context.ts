import { headers } from "next/headers";
import { getDictionary } from "./i18n";
import { defaultLocale, isLocale, type Locale } from "./i18n-core";

/** The worker sets x-sn-locale and x-sn-path for every request (see worker/index.ts). */
export async function getRequestContext() {
  const h = await headers();
  const raw = h.get("x-sn-locale");
  const locale: Locale = isLocale(raw) ? raw : defaultLocale;
  const path = h.get("x-sn-path") || "/";
  return { locale, path, dict: getDictionary(locale), isAdmin: path === "/admin" || path.startsWith("/admin/") };
}
