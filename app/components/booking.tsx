"use client";
import Link from "./link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock3, Compass, Download, Globe2 } from "lucide-react";
import { useI18n } from "@/lib/i18n-client";
import { intlLocale } from "@/lib/i18n-core";
import { SLOT_TIMES } from "@/lib/booking-rules";
import { buildIcs } from "@/lib/ics";
import { addDays, monthOf, mondayOf, weekdayOf } from "@/lib/time";
import { Arrow, Eyebrow } from "./chrome";

type Day = { free: string[]; booked: string[] };
type Availability = { calendarConnected: boolean; today: string; month: string; minMonth: string; maxMonth: string; days: Record<string, Day> };
type Booked = { id: string; status: "confirmed" | "pending"; emailStatus: string; date: string; time: string; dateLabel: string; timeLabel: string; startsAt: number; endsAt: number };
type Form = { stage: string; focus: string; message: string; date: string; time: string; name: string; email: string; company: string; phone: string; consent: boolean; website: string };

const emptyForm: Form = { stage: "", focus: "", message: "", date: "", time: "", name: "", email: "", company: "", phone: "", consent: false, website: "" };

/** Weekdays (Mon–Fri) of a YYYY-MM month, grouped into rows of five. */
function weekRows(month: string): (string | null)[][] {
  const rows = new Map<string, (string | null)[]>();
  for (let d = `${month}-01`; monthOf(d) === month; d = addDays(d, 1)) {
    const wd = weekdayOf(d);
    if (wd < 1 || wd > 5) continue;
    const key = mondayOf(d);
    if (!rows.has(key)) rows.set(key, [null, null, null, null, null]);
    rows.get(key)![wd - 1] = d;
  }
  return [...rows.values()];
}

export function BookingPage() {
  const { t, r, locale, dict, content, list, href } = useI18n();
  const nf = new Intl.NumberFormat(intlLocale(locale));
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(emptyForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Booked | null>(null);
  const [avail, setAvail] = useState<Availability | null>(null);
  const [availState, setAvailState] = useState<"loading" | "ready" | "error">("loading");
  const formRef = useRef<HTMLFormElement>(null);

  const update = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function loadMonth(month?: string) {
    setAvailState("loading");
    try {
      const res = await fetch("/api/availability" + (month ? `?month=${month}` : ""), { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("availability");
      setAvail((await res.json()) as Availability);
      setAvailState("ready");
    } catch {
      setAvailState("error");
    }
  }
  // Loading the calendar on mount is the purpose of this effect.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void loadMonth(); }, []);

  const dateLabel = (date: string) =>
    new Intl.DateTimeFormat(intlLocale(locale), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z"));
  const hourLabel = (time: string) => new Intl.DateTimeFormat(intlLocale(locale), { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, Number(time.slice(0, 2)))));
  const slotRange = (time: string) => {
    const h = Number(time.slice(0, 2));
    return t("booking.schedule.slotRange", { from: hourLabel(`${String(h).padStart(2, "0")}:00`), to: hourLabel(`${String(h + 1).padStart(2, "0")}:00`) });
  };
  const monthTitle = (month: string) => new Intl.DateTimeFormat(intlLocale(locale), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(month + "-15T12:00:00Z"));
  const shiftMonth = (delta: number) => {
    if (!avail) return;
    const target = delta < 0 ? monthOf(addDays(`${avail.month}-01`, -1)) : monthOf(addDays(`${avail.month}-01`, 32));
    if (target < avail.minMonth || target > avail.maxMonth) return;
    void loadMonth(target);
  };

  function next() {
    setError("");
    if (step === 0 && (!form.stage || !form.focus)) return setError(t("booking.errors.stageFocus"));
    if (step === 1 && (!form.date || !form.time)) return setError(t("booking.errors.pickSlot"));
    setStep(step + 1);
  }

  async function submit() {
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/diagnostic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, locale, phone: form.phone || undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<Booked> & { error?: string };
      if (!res.ok || !data.id) {
        const code = data.error ?? "generic";
        const messages = dict.booking.errors as Record<string, string>;
        setError(messages[code] ?? messages.generic);
        if (code === "slot_taken") {
          setStep(1);
          update("time", "");
          void loadMonth(monthOf(form.date));
        }
        return;
      }
      setResult(data as Booked);
      setStep(3);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError(dict.booking.errors.network);
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (step < 2) {
      if (!formRef.current?.reportValidity()) return;
      return next();
    }
    if (!formRef.current?.reportValidity()) return;
    void submit();
  }

  function addToCalendar() {
    if (!result) return;
    const text = buildIcs({
      uid: result.id,
      startMs: result.startsAt,
      endMs: result.endsAt,
      summary: t("booking.ics.summary"),
      description: t("booking.ics.description", { ref: result.id }),
    });
    const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `stepnur-session-${result.id}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const stageIds = content.stages.map((s) => s.id);
  const options = dict.booking.stage.options as Record<string, { label: string; hint: string }>;
  const focusOptions = dict.booking.focus.options as Record<string, string>;
  const dayStatus = (date: string) => {
    const d = avail?.days[date];
    if (!d) return { disabled: true, text: t("booking.schedule.dayUnavailable") };
    if (d.free.length === 0) return { disabled: true, text: t("booking.schedule.dayFull") };
    return { disabled: false, text: t("booking.schedule.dayFree", { n: nf.format(d.free.length) }) };
  };
  const pickedDay = form.date ? avail?.days[form.date] : undefined;
  const weekdayHeads = list("booking.schedule.weekdays");

  if (step === 3 && result) {
    const confirmed = result.status === "confirmed";
    const s = dict.booking.success;
    return (
      <main id="main" className="booking-main">
        <div className="container booking-layout">
          <div className="booking-card booking-card-wide">
            <div className="booking-success">
              <span className="success-icon"><CheckCircle2 size={37} strokeWidth={1.2} /></span>
              <span className="small-label">{s.labelConfirmed}</span>
              <h2>{r(confirmed ? "booking.success.titleConfirmed" : "booking.success.titlePending")}</h2>
              <p>{t(confirmed ? "booking.success.textConfirmed" : "booking.success.textPending", { name: form.name.split(" ")[0] || form.name })}</p>
              <div className="request-summary">
                <div><span>{s.summary.reference}</span><b>{result.id}</b></div>
                <div><span>{s.summary.date}</span><b>{result.dateLabel}</b></div>
                <div><span>{s.summary.time}</span><b>{result.timeLabel}</b></div>
                <div><span>{s.summary.status}</span><b className={confirmed ? "" : "pending-status"}>{confirmed ? s.statusConfirmed : s.statusPending}</b></div>
              </div>
              {confirmed && (
                <p className="form-note">{result.emailStatus === "sent" ? t("booking.success.emailSent", { email: form.email }) : s.emailFailed}</p>
              )}
              {confirmed && <button className="button" onClick={addToCalendar}>{s.calendar} <Download size={16} /></button>}
              <Link href={href("/resources")} className="text-link">{s.explore} <Arrow small /></Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main id="main" className="booking-main">
      <div className="container booking-layout">
        <aside className="booking-intro">
          <Eyebrow>{t("booking.intro.eyebrow")}</Eyebrow>
          <h1>{r("booking.intro.title")}</h1>
          <p>{t("booking.intro.text")}</p>
          <div className="session-details">
            {list("booking.intro.details").map((item, i) => (
              <span key={item}>{[<Clock3 key="a" size={18} />, <Globe2 key="b" size={18} />, <Compass key="c" size={18} />][i]}{item}</span>
            ))}
          </div>
          <div className="session-expect">
            <span className="small-label">{t("booking.intro.exploreLabel")}</span>
            <p>{r("booking.intro.explore")}</p>
          </div>
        </aside>

        <div className="booking-card">
          <div className="booking-progress" aria-label={t("booking.stepAria", { n: step + 1 })}>
            {list("booking.steps").map((label, i) => (
              <div key={label} className={i === step ? "active" : i < step ? "complete" : ""}>
                <span>{i < step ? <Check size={13} /> : "0" + nf.format(i + 1)}</span>
                <small>{label}</small>
              </div>
            ))}
          </div>

          <form ref={formRef} onSubmit={onSubmit} noValidate={false}>
            <div className="form-title">
              <span className="small-label">{t("booking.stepOf", { n: "0" + nf.format(step + 1) })}</span>
              <h2>{list("booking.titles")[step]}</h2>
              <p>{list("booking.subtitles")[step]}</p>
            </div>

            {step === 0 && (
              <>
                <fieldset>
                  <legend>{t("booking.stage.legend")} <span>*</span></legend>
                  <div className="choice-stack">
                    {stageIds.map((id) => (
                      <label key={id} className={form.stage === id ? "choice selected" : "choice"}>
                        <input type="radio" name="stage" value={id} checked={form.stage === id} onChange={() => update("stage", id)} required />
                        <span><b>{options[id].label}</b><small>{options[id].hint}</small></span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <fieldset>
                  <legend>{t("booking.focus.legend")} <span>*</span></legend>
                  <div className="focus-options">
                    {Object.entries(focusOptions).map(([id, label]) => (
                      <label key={id} className={form.focus === id ? "selected" : ""}>
                        <input type="radio" name="focus" value={id} checked={form.focus === id} onChange={() => update("focus", id)} required />
                        {label}
                      </label>
                    ))}
                  </div>
                </fieldset>
              </>
            )}

            {step === 1 && (
              <>
                <label className="field">
                  {t("booking.message.label")} <span>*</span>
                  <textarea required minLength={10} maxLength={2500} rows={5} value={form.message} onChange={(e) => update("message", e.target.value)} placeholder={t("booking.message.placeholder")} />
                </label>

                <fieldset className="schedule">
                  <legend>{t("booking.schedule.legend")} <span>*</span></legend>
                  <p className="schedule-help">{t("booking.schedule.help")}</p>
                  {availState === "loading" && <p className="schedule-status" role="status">{t("booking.schedule.loading")}</p>}
                  {availState === "error" && (
                    <div className="schedule-status" role="alert">
                      <p>{t("booking.schedule.loadError")}</p>
                      <button type="button" className="text-link" onClick={() => loadMonth(avail?.month)}>{t("booking.schedule.retry")}</button>
                    </div>
                  )}
                  {availState === "ready" && avail && (
                    <>
                      <div className="cal-nav">
                        <button type="button" aria-label={t("booking.schedule.prevMonth")} disabled={avail.month <= avail.minMonth} onClick={() => shiftMonth(-1)}><ArrowLeft size={16} /></button>
                        <strong aria-live="polite">{monthTitle(avail.month)}</strong>
                        <button type="button" aria-label={t("booking.schedule.nextMonth")} disabled={avail.month >= avail.maxMonth} onClick={() => shiftMonth(1)}><ArrowRight size={16} /></button>
                      </div>
                      <div className="cal-grid" role="grid" aria-label={monthTitle(avail.month)}>
                        {weekdayHeads.map((w) => <span key={w} className="cal-head" role="columnheader">{w}</span>)}
                        {weekRows(avail.month).flat().map((date, i) =>
                          date ? (
                            <button
                              key={date}
                              type="button"
                              role="gridcell"
                              className={"cal-day" + (form.date === date ? " is-selected" : "")}
                              disabled={dayStatus(date).disabled}
                              aria-selected={form.date === date}
                              onClick={() => { update("date", date); update("time", ""); }}
                            >
                              <b>{nf.format(Number(date.slice(8)))}</b>
                              <small>{dayStatus(date).text}</small>
                            </button>
                          ) : (
                            <span key={"e" + i} className="cal-empty" aria-hidden="true" />
                          ),
                        )}
                      </div>

                      <div className="slot-panel" aria-live="polite">
                        {form.date && pickedDay ? (
                          <>
                            <span className="small-label">{t("booking.schedule.slotsFor", { date: dateLabel(form.date) })}</span>
                            <div className="slot-grid">
                              {SLOT_TIMES.map((time) => {
                                const booked = pickedDay.booked.includes(time);
                                return (
                                  <button key={time} type="button" disabled={booked} aria-pressed={form.time === time} className={"slot" + (form.time === time ? " is-selected" : "") + (booked ? " is-booked" : "")} onClick={() => update("time", time)}>
                                    <span>{slotRange(time)}</span>
                                    <small>{booked ? t("booking.schedule.booked") : ""}</small>
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        ) : (
                          <p className="schedule-status">{t("booking.schedule.pickDay")}</p>
                        )}
                      </div>
                      <small className="tz-note">{t("booking.schedule.tzNote")}</small>
                    </>
                  )}
                </fieldset>
              </>
            )}

            {step === 2 && (
              <>
                <div className="form-row">
                  <label className="field">
                    {t("booking.details.name")} <span>*</span>
                    <input autoComplete="name" required minLength={2} maxLength={120} value={form.name} onChange={(e) => update("name", e.target.value)} placeholder={t("booking.details.namePlaceholder")} />
                  </label>
                  <label className="field">
                    {t("booking.details.company")} <span>*</span>
                    <input autoComplete="organization" required minLength={2} maxLength={180} value={form.company} onChange={(e) => update("company", e.target.value)} placeholder={t("booking.details.companyPlaceholder")} />
                  </label>
                </div>
                <label className="field">
                  {t("booking.details.email")} <span>*</span>
                  <input type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={(e) => update("email", e.target.value)} placeholder={t("booking.details.emailPlaceholder")} />
                </label>
                <label className="field">
                  {t("booking.details.phone")} <small>{t("booking.details.phoneOptional")}</small>
                  <input type="tel" autoComplete="tel" maxLength={40} value={form.phone} onChange={(e) => update("phone", e.target.value)} placeholder={t("booking.details.phonePlaceholder")} />
                </label>
                <div className="booking-review">
                  <span className="small-label">{t("booking.review.label")}</span>
                  <p>
                    {options[form.stage]?.label}<br />
                    {focusOptions[form.focus]}<br />
                    {form.date && `${dateLabel(form.date)} · ${slotRange(form.time)}`}
                  </p>
                  <button type="button" onClick={() => setStep(1)}>{t("booking.review.edit")}</button>
                </div>
                <label className="consent">
                  <input type="checkbox" required checked={form.consent} onChange={(e) => update("consent", e.target.checked)} />
                  <span>{t("booking.consent")} <Link href={href("/privacy")} target="_blank" rel="noreferrer">{t("booking.privacyLink")}</Link></span>
                </label>
              </>
            )}

            {/* Honeypot: hidden from people, filled in by most bots. */}
            <label className="honeypot" aria-hidden="true">
              {t("booking.honeypot")}
              <input name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => update("website", e.target.value)} />
            </label>

            {error && <p className="form-error" role="alert">{error}</p>}

            <div className="form-actions">
              {step > 0 ? (
                <button type="button" className="text-link" disabled={loading} onClick={() => { setError(""); setStep(step - 1); }}><ArrowLeft size={16} /> {t("booking.back")}</button>
              ) : (
                <small>{t("booking.required")}</small>
              )}
              <button type="submit" className="button" disabled={loading || (step === 1 && availState !== "ready")} onClick={step === 1 ? () => setError("") : undefined}>
                {loading ? t("booking.saving") : step === 2 ? t("booking.submit") : t("booking.continue")}
                {!loading && <ArrowRight size={17} />}
              </button>
            </div>
            <p className="form-note">{step === 2 ? t("booking.noteSubmit") : t("booking.noteDefault")}</p>
          </form>
        </div>
      </div>
    </main>
  );
}
