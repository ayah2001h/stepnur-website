"use client";
import Link from "./link";
import { useI18n } from "@/lib/i18n-client";
import { Arrow, Eyebrow } from "./chrome";

export function PrivacyPage() {
  const { t, r, href, dict } = useI18n();
  return (
    <main id="main" className="container privacy-page">
      <Eyebrow>{t("privacy.eyebrow")}</Eyebrow>
      <h1>{r("privacy.title")}</h1>
      <p className="privacy-lead">{t("privacy.lead")}</p>
      <section>
        {dict.privacy.sections.map((s) => (
          <div key={s.h}><h2>{s.h}</h2><p>{s.p}</p></div>
        ))}
      </section>
      <Link className="text-link" href={href("/book-diagnostic")}>{t("privacy.back")} <Arrow small /></Link>
    </main>
  );
}
