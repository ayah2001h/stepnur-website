"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useI18n } from "@/lib/i18n-client";
import { intlLocale } from "@/lib/i18n-core";
import type { AdminData, Counts, BookingRow, Ranked } from "@/lib/admin-data";

type View = "loading" | "login" | "disabled" | "error" | "ready";
type Window = "d1" | "d7" | "d30";
const UPTIME_LABEL = { d1: "admin.status.uptime24", d7: "admin.status.uptime7", d30: "admin.status.uptime30" } as const;

export function AdminPage() {
  const { t, locale } = useI18n();
  const nf = new Intl.NumberFormat(intlLocale("en"));
  const [view, setView] = useState<View>("loading");
  const [data, setData] = useState<AdminData | null>(null);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [busy, setBusy] = useState(false);
  const [eventRange, setEventRange] = useState<Window>("d7");

  async function load() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/status", { cache: "no-store" });
      if (res.status === 401) return setView("login");
      if (res.status === 503) return setView("disabled");
      if (!res.ok) return setView("error");
      setData((await res.json()) as AdminData);
      setView("ready");
    } catch {
      setView("error");
    } finally {
      setBusy(false);
    }
  }
  // Loading on mount is the purpose of this effect: it reads the current session from the server.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, []);

  async function login(event: FormEvent) {
    event.preventDefault();
    setLoginError("");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      if (res.ok) {
        setPassword("");
        return load();
      }
      const code = res.status === 429 ? "locked" : res.status === 503 ? "notConfigured" : "invalid";
      setLoginError(t("admin.login." + code));
    } catch {
      setLoginError(t("admin.login.error"));
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setData(null);
    setView("login");
  }

  if (view === "loading") return <main id="main" className="admin-page container"><p className="admin-muted">{t("admin.refresh")}…</p></main>;

  if (view === "disabled" || view === "login" || view === "error") {
    return (
      <main id="main" className="admin-login container">
        <a className="text-link" href={"/" + locale}>{t("admin.backToSite")}</a>
        <h1>{t("admin.title")}</h1>
        {view === "login" && (
          <form className="admin-card" onSubmit={login}>
            <h2>{t("admin.login.title")}</h2>
            <p>{t("admin.login.text")}</p>
            <label className="field">
              {t("admin.login.password")}
              <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            {loginError && <p className="form-error" role="alert">{loginError}</p>}
            <button className="button" type="submit" disabled={busy}>{t("admin.login.submit")}</button>
          </form>
        )}
        {view === "disabled" && <p className="form-error" role="alert">{t("admin.login.notConfigured")}</p>}
        {view === "error" && (
          <p className="form-error" role="alert">{t("admin.login.error")} <button className="text-link" onClick={load}>{t("admin.refresh")}</button></p>
        )}
      </main>
    );
  }

  if (!data) return null;
  const tr = data.traffic;
  const maxDaily = Math.max(1, ...tr.daily.map((d) => d.visitors));
  const ageDays = { d1: 1, d7: 7, d30: 30 } as const;
  const cutoff = data.generatedAt - ageDays[eventRange] * 86_400_000;
  const events = data.security.events.filter((e) => e.ts >= cutoff);
  const sevCounts = (["high", "medium", "low", "info"] as const).map((s) => [s, events.filter((e) => e.severity === s).length] as const);
  const overall = data.checks.some((c) => c.check !== "app" && c.status === "fail") ? "down" : data.checks.some((c) => c.status === "fail") ? "degraded" : "ok";
  const ms = (n: number | null) => (n === null ? "—" : t("admin.status.latency", { ms: nf.format(n) }));
  const pct = (n: number | null) => (n === null ? t("admin.status.noData") : `${nf.format(n)}%`);
  const weekLabel = (w: string) => t("admin.traffic.weekOf", { date: w });
  const reportDate = data.report.generatedAt ? data.report.generatedAt.slice(0, 16).replace("T", " ") : "";

  return (
    <main id="main" className="admin-page container">
      <header className="admin-top">
        <div>
          <span className="small-label">{t("admin.title").toUpperCase()}</span>
          <h1>{t("admin.title")}</h1>
          <p className="admin-muted">{t("admin.subtitle")}</p>
        </div>
        <div className="admin-actions">
          <span className="admin-muted">{t("admin.generated", { time: data.generatedLabel })}</span>
          <button className="text-link" onClick={load} disabled={busy}>{t("admin.refresh")}</button>
          <button className="text-link" onClick={logout}>{t("admin.signOut")}</button>
          <a className="text-link" href={"/" + locale}>{t("admin.backToSite")}</a>
        </div>
      </header>

      <section className="admin-card admin-overall" data-state={overall}>
        <h2>{t("admin.status.heading")}</h2>
        <p className="admin-big">{t("admin.status.overall." + overall)}</p>
        <div className="admin-list">
          {data.checks.map((c) => (
            <div key={c.check} className="admin-row">
              <span>{t("admin.status.checks." + (c.check === "database" ? "database" : c.check === "calendar" ? "calendar" : c.check === "email" ? "email" : "app"))}</span>
              <span className={"badge badge-" + c.status}>{t("admin.status.state." + (c.status === "ok" ? "ok" : c.status === "fail" ? "fail" : "skipped"))}</span>
              <span className="admin-muted">{ms(c.latencyMs)}{c.detail && c.status !== "ok" ? ` · ${c.detail}` : ""}</span>
            </div>
          ))}
        </div>
        <div className="stat-grid">
          {(["d1", "d7", "d30"] as const).map((w) => (
            <div key={w}><span>{t("admin.status.uptime") + " · " + t(UPTIME_LABEL[w])}</span><b>{pct(data.uptime[w])}</b></div>
          ))}
        </div>
        <p className="admin-muted small">{t("admin.status.note")}</p>
      </section>

      <section className="admin-card">
        <h2>{t("admin.traffic.heading")}</h2>
        <p className="admin-muted">{t("admin.traffic.definition")}</p>
        <div className="stat-grid">
          {(["today", "week", "month"] as const).map((p) => (
            <div key={p} className="stat-period">
              <span className="admin-muted">{t("admin.traffic.periods." + p)}</span>
              <div className="stat-metrics">
                {(["visitors", "pageviews", "clicks", "bookings"] as const).map((m) => (
                  <div key={m}><small>{t("admin.traffic.metrics." + m)}</small><b>{nf.format((tr[p] as Counts)[m])}</b></div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <h3>{t("admin.traffic.daily")}</h3>
        <div className="bar-chart" role="img" aria-label={t("admin.traffic.daily")}>
          {tr.daily.map((d) => (
            <div key={d.day} className="bar" title={`${d.day}: ${d.visitors}`}>
              <i style={{ height: `${Math.max(2, (d.visitors / maxDaily) * 100)}%` }} />
            </div>
          ))}
        </div>
        <CountsTable rows={tr.daily.map((d) => ({ label: d.day, ...d }))} label={t("admin.traffic.table.period")} nf={nf} t={t} />

        <h3>{t("admin.traffic.weekly")}</h3>
        <CountsTable rows={tr.weekly.map((w) => ({ label: weekLabel(w.week), ...w }))} label={t("admin.traffic.table.period")} nf={nf} t={t} />

        <h3>{t("admin.traffic.monthly")}</h3>
        <CountsTable rows={tr.monthly.map((m) => ({ label: m.month, ...m }))} label={t("admin.traffic.table.period")} nf={nf} t={t} />

        <div className="admin-two">
          <RankList title={t("admin.traffic.topPages")} items={tr.topPages} nf={nf} empty={t("admin.traffic.empty")} />
          <RankList title={t("admin.traffic.topClicks")} items={tr.topClicks} nf={nf} empty={t("admin.traffic.empty")} />
          <RankList title={t("admin.traffic.sources")} items={tr.sources.map((s) => ({ ...s, key: s.key || t("admin.traffic.direct") }))} nf={nf} empty={t("admin.traffic.empty")} />
          <RankList title={t("admin.traffic.languages")} items={tr.languages.map((s) => ({ ...s, key: s.key || "—" }))} nf={nf} empty={t("admin.traffic.empty")} />
          <RankList title={t("admin.traffic.devices")} items={tr.devices.map((s) => ({ ...s, key: s.key || "—" }))} nf={nf} empty={t("admin.traffic.empty")} />
        </div>
        <p className="admin-muted small">{t("admin.traffic.botsFiltered")}: {nf.format(tr.botsFiltered)}</p>
      </section>

      <section className="admin-card">
        <h2>{t("admin.bookings.heading")}</h2>
        <h3>{t("admin.bookings.upcoming")}</h3>
        <BookingTable rows={data.bookings.upcoming} t={t} empty={t("admin.bookings.none")} />
        <h3>{t("admin.bookings.emailProblems")}</h3>
        <BookingTable rows={data.bookings.emailProblems} t={t} empty={t("admin.bookings.noProblems")} />
      </section>

      <section className="admin-card">
        <h2>{t("admin.security.heading")}</h2>
        <h3>{t("admin.security.posture")}</h3>
        <div className="admin-list">
          {data.security.posture.map((p) => {
            const base = `admin.security.checks.${p.key}`;
            return (
              <div key={p.key} className="admin-row">
                <span>{t(base + ".name")}</span>
                <span className={"badge badge-" + (p.pass ? "ok" : "fail")}>{p.pass ? t("admin.security.pass") : t("admin.security.fail")}</span>
                <span className="admin-muted">{p.pass ? t(base + ".ok", { domain: p.domain }) : t(base + ".bad", { domain: p.domain })}</span>
              </div>
            );
          })}
        </div>

        <h3>{t("admin.security.reports")}</h3>
        <div className="admin-card admin-inset">
          <b>{t("admin.security.dependencyReport")}</b>
          {data.report.error && data.report.generatedAt === null ? (
            <p className="admin-muted">{t("admin.security.reportNone")}</p>
          ) : data.report.error ? (
            <p className="form-error">{t("admin.security.reportError", { error: data.report.error })}</p>
          ) : (
            <>
              <p className="admin-muted">{t("admin.security.reportDate", { date: reportDate })}</p>
              {data.report.vulnerabilities && (() => {
                const total = Object.values(data.report.vulnerabilities).reduce((a, b) => a + b, 0);
                return total === 0
                  ? <p>{t("admin.security.reportClean", { n: nf.format(data.report.packages ?? 0) })}</p>
                  : <p className="form-error">{t("admin.security.reportFound", { n: nf.format(total) })}</p>;
              })()}
              {data.report.vulnerabilities && (
                <div className="stat-grid">
                  {(["critical", "high", "moderate", "low"] as const).map((lvl) => (
                    <div key={lvl}><span>{t("admin.security.vulnLevels." + lvl)}</span><b>{nf.format(data.report.vulnerabilities![lvl] ?? 0)}</b></div>
                  ))}
                </div>
              )}
              {data.report.advisories.length > 0 && (
                <>
                  <h4>{t("admin.security.advisories")}</h4>
                  <ul className="admin-plain">
                    {data.report.advisories.map((a, i) => <li key={i}><b>{a.name}</b> · {t("admin.security.vulnLevels." + a.severity)} · {a.title}</li>)}
                  </ul>
                </>
              )}
            </>
          )}
          <p className="admin-muted small">{t("admin.security.howToRefresh")}</p>
        </div>

        <div className="admin-events-head">
          <h3>{t("admin.security.events")}</h3>
          <div className="filter-tabs" role="group">
            {(["d1", "d7", "d30"] as const).map((w) => (
              <button key={w} aria-pressed={eventRange === w} onClick={() => setEventRange(w)}>{t("admin.security.eventsRange." + w)}</button>
            ))}
          </div>
        </div>
        <div className="stat-grid">
          {sevCounts.map(([s, n]) => (
            <div key={s}><span>{t("admin.security.severity." + s)}</span><b>{nf.format(n)}</b></div>
          ))}
        </div>
        <h3>{t("admin.security.recent")}</h3>
        {events.length === 0 ? (
          <p className="admin-muted">{t("admin.security.noEvents")}</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>{t("admin.security.when")}</th><th>{t("admin.security.type")}</th><th>{t("admin.security.severityLabel")}</th><th>{t("admin.security.detail")}</th></tr></thead>
              <tbody>
                {events.slice(0, 100).map((e, i) => (
                  <tr key={i}>
                    <td>{new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", dateStyle: "short", timeStyle: "short" }).format(e.ts)}</td>
                    <td>{t("admin.security.types." + e.type)}</td>
                    <td><span className={"badge badge-sev-" + e.severity}>{t("admin.security.severity." + e.severity)}</span></td>
                    <td className="admin-muted">{[e.path, e.detail].filter(Boolean).join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function CountsTable({ rows, label, nf, t }: { rows: (Counts & { label: string })[]; label: string; nf: Intl.NumberFormat; t: (k: string, v?: Record<string, string | number>) => string }) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            <th>{label}</th>
            <th>{t("admin.traffic.table.visitors")}</th>
            <th>{t("admin.traffic.table.pageviews")}</th>
            <th>{t("admin.traffic.table.clicks")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td>{r.label}</td>
              <td>{nf.format(r.visitors)}</td>
              <td>{nf.format(r.pageviews)}</td>
              <td>{nf.format(r.clicks)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RankList({ title, items, nf, empty }: { title: string; items: Ranked[]; nf: Intl.NumberFormat; empty: string }) {
  return (
    <div className="admin-card admin-inset">
      <b>{title}</b>
      {items.length === 0 ? <p className="admin-muted">{empty}</p> : (
        <ol className="rank">
          {items.map((i) => <li key={i.key}><span>{i.key}</span><b>{nf.format(i.n)}</b></li>)}
        </ol>
      )}
    </div>
  );
}

function BookingTable({ rows, t, empty }: { rows: BookingRow[]; t: (k: string, v?: Record<string, string | number>) => string; empty: string }) {
  if (!rows.length) return <p className="admin-muted">{empty}</p>;
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr><th>{t("admin.security.when")}</th><th>{t("admin.bookings.heading")}</th><th>{t("admin.status.heading")}</th><th>{t("admin.security.detail")}</th></tr></thead>
        <tbody>
          {rows.map((b) => (
            <tr key={b.id}>
              <td>{b.date} {b.time}</td>
              <td>{b.company} <span className="admin-muted">{b.id}</span></td>
              <td>{b.status}</td>
              <td className="admin-muted">{b.emailStatus}{b.emailError ? ` · ${b.emailError}` : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
