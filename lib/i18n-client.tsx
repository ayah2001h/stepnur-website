"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { dirOf, format, localePath, lookup, plural, type Dictionary, type Locale } from "./i18n-core";

type Ctx = { locale: Locale; dict: Dictionary };
const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ locale, dictionary, children }: { locale: Locale; dictionary: Dictionary; children: ReactNode }) {
  const value = useMemo(() => ({ locale, dict: dictionary }), [locale, dictionary]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/**
 * Tiny markup for resource strings:
 *   "\n" -> line break,  *text* -> <em>,  {d} -> desktop-only break,  {m} -> mobile-only break
 */
export function rich(text: string): ReactNode {
  const parts = text.split(/(\*[^*]+\*|\n|\{d\}|\{m\})/g).filter((p) => p !== "");
  return parts.map((part, i) => {
    if (part === "\n") return <br key={i} />;
    if (part === "{d}") return <br key={i} className="desktop-only" />;
    if (part === "{m}") return <br key={i} className="mobile-only" />;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
  });
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  const { locale, dict } = ctx;
  return useMemo(() => {
    const t = (path: string, vars?: Record<string, string | number>): string => {
      const value = lookup(dict, path);
      return typeof value === "string" ? format(value, vars) : path;
    };
    const list = (path: string): string[] => {
      const value = lookup(dict, path);
      return Array.isArray(value) ? (value as string[]) : [];
    };
    return {
      locale,
      dict,
      dir: dirOf(locale),
      t,
      /** translate and render the resource-string markup */
      r: (path: string, vars?: Record<string, string | number>) => rich(t(path, vars)),
      list,
      content: dict.content,
      href: (path = "/") => localePath(locale, path),
      count: (n: number) => plural(locale, dict.resourcesPage.count, n),
    };
  }, [locale, dict]);
}
