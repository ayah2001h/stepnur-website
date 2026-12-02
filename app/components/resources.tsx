"use client";
import Link from "./link";
import { useState } from "react";
import { ArrowLeft, Compass, Download, Search, X } from "lucide-react";
import { useI18n } from "@/lib/i18n-client";
import type { Guide } from "@/lib/i18n";
import { Arrow, CTA, PageIntro } from "./chrome";

const CATEGORY_ORDER = ["assessment", "planning", "systems", "project"] as const;

function ResourceVisual({ guide }: { guide: Guide }) {
  const { t, content } = useI18n();
  return (
    <div className={"resource-visual " + guide.color} aria-hidden="true">
      <span className="visual-index">{t("resourcesPage.card.visualLabel")}</span>
      {guide.category === "assessment" ? <div className="visual-rings"><i /><i /><i /><span /></div>
        : guide.category === "project" ? <div className="visual-project"><span /><span /><span /><i /><i /><i /></div>
        : guide.category === "systems" ? <div className="visual-systems"><i /><i /><i /><span /><span /></div>
        : <div className="visual-pillars"><i /><i /><i /></div>}
      <span className="visual-category">{content.categories[guide.category as keyof typeof content.categories]}</span>
      <Arrow small />
    </div>
  );
}

export function ResourceCard({ guide }: { guide: Guide }) {
  const { t, href, content } = useI18n();
  return (
    <Link className="resource-card" href={href("/resources/" + guide.slug)}>
      <ResourceVisual guide={guide} />
      <div className="resource-meta">
        <span>{content.categories[guide.category as keyof typeof content.categories]}</span>
        <span>{t("resourcesPage.card.minutes", { n: guide.minutes })}</span>
      </div>
      <h3>{guide.title}</h3>
      <p>{guide.description}</p>
      <span className="text-link">{t("resourcesPage.card.read")} <Arrow small /></span>
    </Link>
  );
}

export function ResourcesPage() {
  const { t, r, href, content, count } = useI18n();
  const [category, setCategory] = useState<string>("all");
  const [search, setSearch] = useState("");
  const filtered = content.guides.filter(
    (g) => (category === "all" || g.category === category) && `${g.title} ${g.description} ${content.categories[g.category as keyof typeof content.categories]}`.toLowerCase().includes(search.toLowerCase().trim()),
  );
  const reset = () => { setSearch(""); setCategory("all"); };
  return (
    <main id="main">
      <PageIntro label={t("resourcesPage.intro.label")} title={r("resourcesPage.intro.title")} text={t("resourcesPage.intro.text")} />
      <section className="container resource-library">
        <div className="resource-toolbar">
          <div className="filter-tabs" role="group" aria-label={t("resourcesPage.filterLabel")}>
            {["all", ...CATEGORY_ORDER].map((c) => (
              <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>{content.categories[c as keyof typeof content.categories]}</button>
            ))}
          </div>
          <label className="search-field">
            <Search size={17} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("resourcesPage.searchPlaceholder")} aria-label={t("resourcesPage.searchLabel")} />
            {search && <button onClick={() => setSearch("")} aria-label={t("resourcesPage.clearSearch")}><X size={15} /></button>}
          </label>
        </div>
        <div className="library-count" aria-live="polite">{count(filtered.length)}<span>{t("resourcesPage.tagline")}</span></div>
        {filtered.length ? (
          <div className="resources-grid library-grid">{filtered.map((g) => <ResourceCard key={g.slug} guide={g} />)}</div>
        ) : (
          <div className="empty-state">
            <Search size={30} />
            <h3>{t("resourcesPage.empty.title")}</h3>
            <p>{t("resourcesPage.empty.text")}</p>
            <button className="text-link" onClick={reset}>{t("resourcesPage.empty.button")} <Arrow small /></button>
          </div>
        )}
        <div className="resource-note">
          <Compass size={25} />
          <div><h3>{t("resourcesPage.note.title")}</h3><p>{t("resourcesPage.note.text")}</p></div>
          <Link href={href("/book-diagnostic")} className="text-link" data-track="cta:resources-note">{t("resourcesPage.note.link")} <Arrow small /></Link>
        </div>
      </section>
      <CTA />
    </main>
  );
}

export function GuidePage({ guide }: { guide: Guide }) {
  const { t, href, content, locale } = useI18n();
  const [downloaded, setDownloaded] = useState(false);

  function download() {
    const w = (k: string) => t("guidePage.worksheet." + k);
    const blank = "____________________";
    const items = guide.checklist
      .map((x, i) => `${i + 1}. [ ] ${x}\n   ${w("itemOwner")}: __________  ${w("due")}: __________  ${w("notes")}: ${blank}`)
      .join("\n\n");
    const text = `STEPNUR — ${guide.title}\n${w("title")}\n\n${w("business")}: ${blank}\n${w("reviewDate")}: ${blank}\n${w("owner")}: ${blank}\n\n${items}\n\n${w("priorities")}:\n1. ${blank}\n2. ${blank}\n3. ${blank}\n\n${w("disclaimer")}\n`;
    const blob = new Blob(["﻿" + text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = t("guidePage.worksheet.fileName", { slug: guide.slug });
    a.click();
    URL.revokeObjectURL(url);
    setDownloaded(true);
  }

  return (
    <main id="main">
      <article className="container guide-article">
        <Link className="text-link back-link" href={href("/resources")}><ArrowLeft size={16} /> {t("guidePage.back")}</Link>
        <div className="guide-header">
          <span className="small-label">{content.categories[guide.category as keyof typeof content.categories]} <i> / </i> {t("guidePage.minRead", { n: guide.minutes })}</span>
          <h1>{guide.title}</h1>
          <p>{guide.description}</p>
          <span className="guide-byline">{t("guidePage.byline")}</span>
        </div>
        <div className="guide-layout">
          <div className="guide-body">
            {guide.sections.map((s, i) => (
              <section key={s.title} id={"section-" + i}>
                <span className="section-counter">0{i + 1}</span>
                <h2>{s.title}</h2>
                <p>{s.text}</p>
                {"points" in s && s.points && <ul>{s.points.map((p) => <li key={p}>{p}</li>)}</ul>}
              </section>
            ))}
            <div className="guide-final"><h3>{t("guidePage.nextTitle")}</h3><p>{t("guidePage.nextText")}</p></div>
          </div>
          <aside className="guide-aside">
            <span className="small-label">{t("guidePage.inThis")}</span>
            {guide.sections.map((s, i) => <a key={s.title} href={"#section-" + i}><span>0{i + 1}</span>{s.title}</a>)}
            <div className="download-box">
              <Download size={24} />
              <h3>{t("guidePage.download.title")}</h3>
              <p>{t("guidePage.download.text")}</p>
              <button className="button" onClick={download} data-track={"download:" + guide.slug + ":" + locale}>{t("guidePage.download.button")} <Download size={16} /></button>
              <small aria-live="polite">{downloaded ? t("guidePage.download.ready") : t("guidePage.download.idle")}</small>
            </div>
          </aside>
        </div>
      </article>
      <CTA />
    </main>
  );
}
