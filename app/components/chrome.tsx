"use client";
import Link from "./link";
import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { useI18n } from "@/lib/i18n-client";
import { stripLocale } from "@/lib/i18n-core";

export const Arrow = ({ small = false }: { small?: boolean }) => <ArrowUpRight size={small ? 16 : 18} strokeWidth={1.6} />;

export function Brand() {
  const { t, href } = useI18n();
  return (
    <Link href={href("/")} className="brand" aria-label={t("common.brandHome")}>
      <img src="/stepnur-logo.png" alt="" width="40" height="49" />
      <span>{t("meta.siteName")}<small>{t("common.tagline")}</small></span>
    </Link>
  );
}

/** Full page load on purpose: the document language and direction are set by the server. */
function LanguageSwitch() {
  const { locale, t } = useI18n();
  const pathname = usePathname() || "/";
  const other = locale === "ar" ? "en" : "ar";
  const { path } = stripLocale(pathname);
  const target = `/${other}${path === "/" ? "" : path}`;
  return (
    <a className="lang-switch" href={target} lang={other} hrefLang={other} aria-label={t("nav.switchToLabel")} data-track={"lang:" + other}>
      {t("nav.switchTo")}
    </a>
  );
}

export function Header() {
  const { t, href } = useI18n();
  const { path: pathname } = stripLocale(usePathname() || "/");
  const [open, setOpen] = useState(false);
  const nav: [string, string][] = [
    [t("nav.home"), "/"],
    [t("nav.solutions"), "/solutions"],
    [t("nav.methodology"), "/methodology"],
    [t("nav.resources"), "/resources"],
  ];
  const isCurrent = (path: string) => pathname === path;
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Brand />
        <nav className={open ? "main-nav is-open" : "main-nav"} aria-label={t("nav.label")}>
          {nav.map(([name, path]) => (
            <Link key={path} href={href(path)} aria-current={isCurrent(path) ? "page" : undefined} onClick={() => setOpen(false)}>{name}</Link>
          ))}
          <LanguageSwitch />
          <Link className="button button-nav" href={href("/book-diagnostic")} data-track="cta:header-book" onClick={() => setOpen(false)}>
            {t("nav.book")} <Arrow />
          </Link>
        </nav>
        <button className="menu-toggle" aria-label={open ? t("nav.closeMenu") : t("nav.openMenu")} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}

export function Footer() {
  const { t, r, href } = useI18n();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-main">
          <div>
            <Brand />
            <p>{r("footer.tagline")}</p>
            <span className="footer-place"><span /> {t("footer.place")}</span>
          </div>
          <div>
            <span className="footer-label">{t("footer.explore")}</span>
            <Link href={href("/solutions")}>{t("footer.ourSolutions")}</Link>
            <Link href={href("/methodology")}>{t("footer.theMethodology")}</Link>
            <Link href={href("/resources")}>{t("footer.resources")}</Link>
          </div>
          <div>
            <span className="footer-label">{t("footer.nextStep")}</span>
            <p>{r("footer.nextText")}</p>
            <Link className="text-link" href={href("/book-diagnostic")} data-track="cta:footer-book">{t("footer.nextLink")} <Arrow small /></Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>{t("footer.copyright", { year: new Date().getFullYear() })}</span>
          <span>{t("footer.motto")}</span>
          <Link href={href("/privacy")}>{t("footer.privacy")}</Link>
        </div>
      </div>
    </footer>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <div className="eyebrow"><span />{children}</div>;
}

export function CTA() {
  const { t, r, href } = useI18n();
  return (
    <section className="cta-section">
      <div className="container cta-inner">
        <div>
          <Eyebrow>{t("cta.eyebrow")}</Eyebrow>
          <h2>{r("cta.title")}</h2>
        </div>
        <div>
          <p>{r("cta.text")}</p>
          <Link className="button" href={href("/book-diagnostic")} data-track="cta:section-book">{t("cta.button")} <Arrow /></Link>
        </div>
      </div>
    </section>
  );
}

export function PageIntro({ label, title, text, children }: { label: string; title: ReactNode; text: string; children?: ReactNode }) {
  return (
    <section className="page-intro container">
      <Eyebrow>{label}</Eyebrow>
      <div className="page-intro-row">
        <h1>{title}</h1>
        <div><p>{text}</p>{children}</div>
      </div>
    </section>
  );
}
