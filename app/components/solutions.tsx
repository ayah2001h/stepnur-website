"use client";
import Link from "./link";
import { useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n-client";
import { Arrow, CTA, Eyebrow, PageIntro } from "./chrome";

export function SolutionsPage() {
  const { t, r, href, content, dict } = useI18n();
  const [selected, setSelected] = useState(0);
  // Reads ?stage= from the URL once the page has loaded in the browser.
  useEffect(() => {
    const n = Number(new URLSearchParams(window.location.search).get("stage"));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if ([0, 1, 2].includes(n)) setSelected(n);
  }, []);
  const stage = content.stages[selected];
  return (
    <main id="main">
      <PageIntro label={t("solutionsPage.intro.label")} title={r("solutionsPage.intro.title")} text={t("solutionsPage.intro.text")}>
        <Link className="text-link" href={href("/book-diagnostic")} data-track="cta:solutions-intro">{t("solutionsPage.intro.link")} <Arrow small /></Link>
      </PageIntro>
      <div className="container solution-jump">
        {content.solutions.map((s) => <a key={s.id} href={"#" + s.id}><span>{s.number}</span>{s.title}<Arrow small /></a>)}
      </div>
      <section className="container service-details">
        {content.solutions.map((s) => (
          <article className="service-detail" key={s.id} id={s.id}>
            <div className="service-heading">
              <span className="large-number">{s.number}</span>
              <h2>{s.title}</h2>
              <p>{s.text}</p>
              <Link className="text-link" href={href("/book-diagnostic")} data-track={"cta:solution-" + s.id}>{t("solutionsPage.discuss")} <Arrow small /></Link>
            </div>
            <div className="service-deliverables">
              <span className="small-label">{t("solutionsPage.includesLabel")}</span>
              {s.includes.map((item) => <div className="deliverable" key={item}><Check size={17} />{item}</div>)}
              <div className="outcome"><span>{t("solutionsPage.outcomeLabel")}</span><p>{s.result}</p></div>
            </div>
          </article>
        ))}
      </section>
      <section className="stage-selector" id="your-stage">
        <div className="container">
          <div className="section-head">
            <div><Eyebrow>{t("solutionsPage.selector.eyebrow")}</Eyebrow><h2>{r("solutionsPage.selector.title")}</h2></div>
            <p>{t("solutionsPage.selector.text")}</p>
          </div>
          <div className="stage-tabs" role="tablist" aria-label={t("solutionsPage.selector.tabsLabel")}>
            {content.stages.map((s, i) => (
              <button key={s.id} id={"stage-tab-" + i} role="tab" aria-selected={selected === i} aria-controls="stage-panel" onClick={() => setSelected(i)}>
                {s.number}<span>{s.name}</span><Arrow small />
              </button>
            ))}
          </div>
          <div className="stage-panel" id="stage-panel" role="tabpanel" aria-labelledby={"stage-tab-" + selected}>
            <div>
              <span className="small-label">{t("solutionsPage.selector.startLabel")}</span>
              <h3>{stage.title}</h3>
              <p>{stage.text}</p>
            </div>
            <div>
              {stage.items.map((item, i) => <div className="stage-item" key={item}><span>0{i + 1}</span>{item}</div>)}
              <Link className="text-link" href={href("/book-diagnostic")} data-track="cta:stage-panel">{t("solutionsPage.selector.link")} <Arrow small /></Link>
            </div>
          </div>
        </div>
      </section>
      <section className="section container faq-section">
        <div><Eyebrow>{t("solutionsPage.faq.eyebrow")}</Eyebrow><h2>{r("solutionsPage.faq.title")}</h2></div>
        <div className="faqs">
          {dict.solutionsPage.faq.items.map((item) => (
            <details key={item.q}><summary>{item.q}<Plus size={18} /></summary><p>{item.a}</p></details>
          ))}
        </div>
      </section>
      <CTA />
    </main>
  );
}
