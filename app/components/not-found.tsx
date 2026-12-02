"use client";
import Link from "./link";
import { useI18n } from "@/lib/i18n-client";

export function NotFoundContent() {
  const { t, r, href } = useI18n();
  return (
    <main id="main" className="container not-found">
      <span className="eyebrow">{t("notFound.eyebrow")}</span>
      <h1>{r("notFound.title")}</h1>
      <p>{t("notFound.text")}</p>
      <Link href={href("/")} className="button">{t("notFound.button")} <span>↗</span></Link>
    </main>
  );
}
