"use client";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useI18n } from "@/lib/i18n-client";
import { CTA, Eyebrow, PageIntro } from "./chrome";

/** [sculpture x %, sculpture y %, label x %, label y %] positions over methodology-journey.jpg */
const journeyPos = [[16.3, 82.6, 1.9, 69.9], [33.3, 71.1, 16.2, 60.2], [47.8, 61.8, 33.6, 50.5], [60.2, 53.6, 42.1, 40.8], [69.7, 40, 52.6, 31.1], [78.9, 29, 55.3, 21.5], [89.2, 16.5, 62, 10.7]];

export function MethodologyPage() {
  const { t, r, dict, content } = useI18n();
  const [active, setActive] = useState<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const m = active === null ? null : content.methodology[active];

  const pick = (i: number, tap = false) => {
    setActive(i);
    if (tap && typeof window !== "undefined" && window.matchMedia("(max-width:900px)").matches) {
      setTimeout(() => panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
    }
  };

  return (
    <main id="main">
      <PageIntro label={t("methodPage.intro.label")} title={r("methodPage.intro.title")} text={t("methodPage.intro.text")} />
      <section className="methodology-workspace container">
        <div className="methodology-topline">
          <span>{t("methodPage.topline.left")}</span>
          <span>{t("methodPage.topline.right")} <ArrowRight size={14} /></span>
        </div>
        <div className="journey">
          <div className="journey-stage" role="group" aria-label={t("methodPage.journey.groupLabel")}>
            <img className="journey-art" src="/methodology-journey.jpg" alt={t("methodPage.journey.artAlt")} width="1055" height="1491" />
            {content.methodology.map((st, i) => {
              const [x, y, lx, ly] = journeyPos[i];
              const on = active === i;
              const words = st.name.split(" ");
              return (
                <div key={st.name} className={"journey-item" + (on ? " is-active" : "") + (active !== null && !on ? " is-dim" : "")}>
                  <button type="button" className="journey-hotspot" style={{ left: x + "%", top: y + "%" }} aria-label={t("methodPage.journey.stageAria", { n: i + 1, name: st.name })} aria-pressed={on} onMouseEnter={() => pick(i)} onFocus={() => pick(i)} onClick={() => pick(i, true)} />
                  <button type="button" className="journey-label" style={{ left: lx + "%", top: ly + "%" }} onMouseEnter={() => pick(i)} onFocus={() => pick(i)} onClick={() => pick(i, true)} tabIndex={-1} aria-hidden="true">
                    <i>0{i + 1}</i>
                    <b>{words.length > 1 ? <>{words[0]}<br />{words.slice(1).join(" ")}</> : st.name}</b>
                  </button>
                </div>
              );
            })}
          </div>
          <div className="journey-panel" ref={panelRef} aria-live="polite">
            {m && active !== null ? (
              <div className="journey-detail" key={active}>
                <span className="small-label">{t("methodPage.journey.stageOf", { n: "0" + (active + 1) })}</span>
                <span className="journey-name">{m.name}</span>
                <h2>{m.line}</h2>
                <p>{m.text}</p>
                <div className="method-activities">{m.activities.map((a) => <span key={a}><Check size={15} />{a}</span>)}</div>
                <div className="method-output"><span>{t("methodPage.journey.outputLabel")}</span><p>{m.output}</p></div>
                <div className="method-controls">
                  <button aria-label={t("methodPage.journey.prev")} disabled={active === 0} onClick={() => pick(active - 1)}><ArrowLeft size={18} /></button>
                  <span>0{active + 1} <i>/ 07</i></span>
                  <button aria-label={t("methodPage.journey.next")} disabled={active === content.methodology.length - 1} onClick={() => pick(active + 1)}><ArrowRight size={18} /></button>
                </div>
              </div>
            ) : (
              <div className="journey-detail journey-empty">
                <span className="small-label">{t("methodPage.journey.emptyLabel")}</span>
                <h2>{t("methodPage.journey.emptyTitle")}</h2>
                <p>{t("methodPage.journey.emptyText")}</p>
                <div className="journey-index">
                  {content.methodology.map((st, i) => (
                    <button type="button" key={st.name} onMouseEnter={() => pick(i)} onFocus={() => pick(i)} onClick={() => pick(i, true)}><i>0{i + 1}</i>{st.name}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
      <section className="section container principles">
        <div><Eyebrow>{t("methodPage.principles.eyebrow")}</Eyebrow><h2>{r("methodPage.principles.title")}</h2></div>
        <div className="principle-grid">
          {dict.methodPage.principles.items.map((item, i) => <div key={item.title}><span>0{i + 1}</span><h3>{item.title}</h3><p>{item.text}</p></div>)}
        </div>
      </section>
      <CTA />
    </main>
  );
}
