"use client";
import Link from "./link";
import { ChartNoAxesCombined, Compass, Layers3 } from "lucide-react";
import { Arrow, CTA, Eyebrow } from "./chrome";
import { useI18n } from "@/lib/i18n-client";

import { ResourceCard } from "./resources";

function Sculpture() {
  const { t, list } = useI18n();
  const words = list("sculpture.words");
  return (
    <div className="sculpture-wrap" aria-label={t("sculpture.aria")} role="img">
      <div className="art-caption"><span>{t("sculpture.caption")}</span><span>{t("sculpture.range")}</span></div>
      <svg className="sculpture" viewBox="0 0 600 570" aria-hidden="true"><defs><linearGradient id="stone" x1="0" x2="1"><stop stopColor="#e2dacb"/><stop offset=".38" stopColor="#faf7ef"/><stop offset=".73" stopColor="#eee7da"/><stop offset="1" stopColor="#c9bda5"/></linearGradient><linearGradient id="front" x1="0" y1="0" x2=".9" y2=".5"><stop stopColor="#fffdf8"/><stop offset="1" stopColor="#e6ddcc"/></linearGradient><linearGradient id="gold" x1="0" x2="1"><stop stopColor="#796139"/><stop offset=".3" stopColor="#e1c693"/><stop offset=".6" stopColor="#a1824d"/><stop offset=".85" stopColor="#e8d0a1"/><stop offset="1" stopColor="#8f7140"/></linearGradient><linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#f4f0e8" stopOpacity="0"/><stop offset="1" stopColor="#e8e1d3"/></linearGradient><filter id="shadow" x="-50%" y="-50%" width="200%" height="230%"><feGaussianBlur stdDeviation="16"/></filter><filter id="soft"><feGaussianBlur stdDeviation="3"/></filter><radialGradient id="halo"><stop stopColor="#e3d3b5" stopOpacity=".6"/><stop offset="1" stopColor="#eee6d7" stopOpacity="0"/></radialGradient></defs><ellipse cx="315" cy="266" rx="250" ry="255" fill="url(#halo)"/><path d="M0 387L600 364V570H0Z" fill="url(#floor)"/><g fill="none" stroke="#cfc3ad" strokeWidth=".65" opacity=".6"><path d="M28 454L329 309 576 440M40 480L329 341 563 466M54 506L329 372 547 493"/><path d="M70 432L284 546M152 392L389 518M235 352L487 484"/><circle cx="317" cy="277" r="184" strokeDasharray="2 7" opacity=".7"/></g><ellipse cx="328" cy="470" rx="166" ry="31" fill="#9d8e72" opacity=".3" filter="url(#shadow)"/><path d="M158 433L337 348 485 419 309 510Z" fill="#c8bda7"/><path d="M158 420L337 335 485 406 309 497Z" fill="url(#front)"/><path d="M158 420V433L309 510V497Z" fill="#d2c7b4"/><path d="M309 497L485 406V419L309 510Z" fill="#bfb098"/><ellipse cx="337" cy="412" rx="109" ry="25" fill="#a9997b" opacity=".3" filter="url(#soft)"/>
        <path d="M232 382V182C232 109 271 70 319 70 369 70 408 110 408 182V382L379 398V187C379 138 355 112 323 112 291 112 267 138 267 187V400Z" fill="#c1b398"/><path d="M209 394V191C209 118 248 78 296 78 346 78 385 118 385 191V394L356 410V197C356 147 332 122 300 122 268 122 244 147 244 197V412Z" fill="url(#stone)"/><path d="M209 394L232 382 267 400 244 412Z" fill="#c3b59d"/><path d="M244 197C244 147 268 122 300 122 309 122 317 124 324 127 296 129 267 150 267 187V400L244 412Z" fill="#b2a48b"/><path d="M385 191C385 118 346 78 296 78L319 70C369 70 408 110 408 182V382L385 394Z" fill="url(#front)"/>
        <path d="M294 416V262C294 216 318 192 349 192 380 192 404 216 404 262V416L383 427V265C383 238 369 223 350 223 331 223 318 238 318 265V428Z" fill="url(#gold)"/><path d="M280 423V268C280 223 304 198 335 198 366 198 390 223 390 268V423L370 434V272C370 244 355 230 337 230 318 230 304 244 304 272V436Z" fill="url(#front)"/><path d="M390 268C390 223 366 198 335 198L349 192C380 192 404 216 404 262V416L390 423Z" fill="#d7c6a7"/>
        <ellipse cx="315" cy="291" rx="153" ry="67" transform="rotate(-31 315 291)" fill="none" stroke="#b2a081" strokeWidth="2"/><path d="M178 361C199 397 285 373 361 327 438 281 479 230 456 208" fill="none" stroke="url(#gold)" strokeWidth="6"/><path d="M178 359C199 395 285 371 361 325 438 279 479 228 456 206" fill="none" stroke="#e5d2aa" strokeWidth="1"/><circle cx="454" cy="207" r="5" fill="#a58a57"/>
        <path d="M125 148H176M150 123V173M464 370H502M483 351V389" stroke="#bba47d" opacity=".6" strokeWidth=".7"/><path d="M85 115V415M80 115H90M80 415H90" stroke="#c4b89f" strokeWidth=".6" strokeDasharray="3 5"/><text x="73" y="283" transform="rotate(-90 73 283)" fontSize="9" fill="#9a8d74" fontFamily="Arial" letterSpacing="3">{t("sculpture.builtWith")}</text></svg>
      <div className="art-footer">{words.map((w) => <span key={w}><i />{w}</span>)}</div>
    </div>
  );
}

function HomeChallenges() {
  const { t, r, href, content } = useI18n();
  return (
    <section className="business-challenges" id="business-challenges" aria-labelledby="challenges-heading">
      <div className="container">
        <div className="section-head">
          <div>
            <Eyebrow>{t("home.challenges.eyebrow")}</Eyebrow>
            <h2 id="challenges-heading">{r("home.challenges.title")}</h2>
          </div>
          <p>{t("home.challenges.text")}</p>
        </div>
        <ol className="challenge-list">
          {content.businessChallenges.map((challenge, index) => (
            <li key={challenge.title}>
              <span className="challenge-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <div><h3>{challenge.title}</h3><p>{challenge.description}</p></div>
            </li>
          ))}
        </ol>
        <div className="challenge-next-step">
          <div><h3>{t("home.challenges.nextTitle")}</h3><p>{t("home.challenges.nextText")}</p></div>
          <Link className="text-link" href={href("/book-diagnostic")} data-track="cta:challenges">{t("home.challenges.link")} <Arrow small /></Link>
        </div>
      </div>
    </section>
  );
}

export function HomePage() {
  const { t, r, href, list, content } = useI18n();
  const footnote = list("home.hero.footnote");
  const tags = list("home.stages.tags");
  const icons = [<Compass key="c" />, <Layers3 key="l" />, <ChartNoAxesCombined key="g" />];
  return (
    <main id="main">
      <section className="home-hero container">
        <div className="hero-copy">
          <Eyebrow>{t("home.hero.eyebrow")}</Eyebrow>
          <h1>{r("home.hero.title")}</h1>
          <p>{t("home.hero.text")}</p>
          <div className="hero-actions">
            <Link className="button" href={href("/solutions")} data-track="cta:hero-solutions">{t("home.hero.primary")} <Arrow /></Link>
            <Link className="text-link" href={href("/methodology")}>{t("home.hero.secondary")} <Arrow small /></Link>
          </div>
          <div className="hero-footnote">
            <span />
            {footnote.map((item, i) => (
              <span key={item} className="footnote-item">{i > 0 && <b className="footnote-sep" aria-hidden="true">|</b>}{item}</span>
            ))}
          </div>
        </div>
        <Sculpture />
      </section>
      <section className="belief-band">
        <div className="container">
          <span>{t("home.belief.label")}</span>
          <p>{r("home.belief.text")}</p>
          <Link href={href("/solutions")} aria-label={t("home.belief.aria")}><Arrow /></Link>
        </div>
      </section>
      <HomeChallenges />
      <section className="section container">
        <div className="section-head">
          <div><Eyebrow>{t("home.stages.eyebrow")}</Eyebrow><h2>{r("home.stages.title")}</h2></div>
          <p>{t("home.stages.text")}</p>
        </div>
        <div className="stage-grid">
          {content.stages.map((s, i) => (
            <Link className="stage-card" href={href(`/solutions?stage=${i}#your-stage`)} key={s.id}>
              <div className="stage-top"><span>0{i + 1}</span>{icons[i]}</div>
              <span className="small-label">{tags[i]}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
              <span className="stage-link">{t("home.stages.link")} <Arrow small /></span>
            </Link>
          ))}
        </div>
      </section>
      <section className="solutions-overview">
        <div className="container solution-split">
          <div>
            <Eyebrow>{t("home.how.eyebrow")}</Eyebrow>
            <h2>{r("home.how.title")}</h2>
            <p>{t("home.how.text")}</p>
            <Link className="text-link" href={href("/solutions")}>{t("home.how.link")} <Arrow small /></Link>
          </div>
          <div className="solution-list">
            {content.solutions.map((s) => (
              <Link href={href("/solutions#" + s.id)} className="solution-row" key={s.id}>
                <span className="solution-number">{s.number}</span>
                <div><h3>{s.title}</h3><p>{s.short}</p></div>
                <span className="circle-arrow"><Arrow /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section className="section container methodology-teaser">
        <div className="method-copy">
          <Eyebrow>{t("home.method.eyebrow")}</Eyebrow>
          <h2>{r("home.method.title")}</h2>
          <p>{t("home.method.text")}</p>
          <Link className="text-link" href={href("/methodology")}>{t("home.method.link")} <Arrow small /></Link>
        </div>
        <div className="method-orbit">
          <span className="orbit-small">{t("home.method.orbitSmall")}</span>
          <div className="orbit-center"><span>{t("home.method.center")}</span><small>{t("home.method.centerSmall")}</small></div>
          <div className="orbit-stages">{content.methodology.map((m, i) => <span key={m.name}><b>0{i + 1}</b>{m.name}</span>)}</div>
        </div>
      </section>
      <section className="resources-home">
        <div className="container">
          <div className="section-head">
            <div><Eyebrow>{t("home.resources.eyebrow")}</Eyebrow><h2>{r("home.resources.title")}</h2></div>
            <Link href={href("/resources")} className="text-link">{t("home.resources.all")} <Arrow small /></Link>
          </div>
          <div className="resources-grid">{content.guides.slice(0, 3).map((g) => <ResourceCard key={g.slug} guide={g} />)}</div>
        </div>
      </section>
      <CTA />
    </main>
  );
}
