/** Pure helpers shared by server and client code. Does not import the dictionaries, so the client bundle stays small. */
import type en from "../locales/en.json";

export type Dictionary = typeof en;
export type Guide = Dictionary["content"]["guides"][number];
export const locales = ["en", "ar"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export const isLocale = (value: unknown): value is Locale =>
  typeof value === "string" && (locales as readonly string[]).includes(value);

export const dirOf = (locale: Locale) => (locale === "ar" ? "rtl" : "ltr");

/** Latin digits are kept for Arabic so numbers and times read the same way everywhere. */
export const intlLocale = (locale: Locale) => (locale === "ar" ? "ar-u-nu-latn" : "en-US");

/** ("ar", "/solutions") -> "/ar/solutions" */
export function localePath(locale: Locale, path = "/") {
  const clean = path.startsWith("/") ? path : "/" + path;
  return clean === "/" ? `/${locale}` : `/${locale}${clean}`;
}

/** "/ar/solutions?x" -> { locale: "ar", path: "/solutions" } */
export function stripLocale(pathname: string): { locale: Locale | null; path: string } {
  const match = pathname.match(/^\/(en|ar)(\/.*)?$/);
  if (!match) return { locale: null, path: pathname || "/" };
  return { locale: match[1] as Locale, path: match[2] || "/" };
}

/** Look up "a.b.0.c" in a dictionary object. */
export function lookup(dict: unknown, path: string): unknown {
  let node: unknown = dict;
  for (const part of path.split(".")) {
    if (node === null || typeof node !== "object") return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return node;
}

/** Replace {name} placeholders. */
export function format(text: string, vars?: Record<string, string | number>) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, key) => (key in vars ? String(vars[key]) : whole));
}

/** Plural form for a count, e.g. forms = { one, two, few, many, other, zero } */
export function plural(locale: Locale, forms: Record<string, string>, n: number) {
  const category = new Intl.PluralRules(locale === "ar" ? "ar" : "en").select(n);
  return format(forms[category] ?? forms.other, { n });
}

export function localeFromAcceptLanguage(header: string | null): Locale {
  if (!header) return defaultLocale;
  const first = header.split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("ar") ? "ar" : "en";
}
