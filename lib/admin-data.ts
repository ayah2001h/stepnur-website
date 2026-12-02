import { env } from "cloudflare:workers";
import { and, eq, gte, inArray, ne, or } from "drizzle-orm";
import { getDb } from "../db";
import { diagnosticRequests } from "../db/schema";
import { config } from "./config";
import { runHealthChecks, type CheckName, type CheckStatus } from "./health";
import { addDays, dayOf, formatBeirut, mondayOf, monthOf } from "./time";
import reportFile from "./security-report.json";

export type Counts = { visitors: number; pageviews: number; clicks: number; bookings: number };
export type BookingRow = { id: string; company: string; date: string; time: string; status: string; emailStatus: string; emailError: string | null };
export type Ranked = { key: string; n: number };
export type AdminData = {
  generatedAt: number;
  generatedLabel: string;
  checks: { check: CheckName; status: CheckStatus; latencyMs: number | null; detail: string | null }[];
  uptime: { d1: number | null; d7: number | null; d30: number | null };
  traffic: {
    today: Counts;
    week: Counts;
    month: Counts;
    daily: (Counts & { day: string })[];
    weekly: (Counts & { week: string })[];
    monthly: (Counts & { month: string })[];
    topPages: Ranked[];
    topClicks: Ranked[];
    sources: Ranked[];
    languages: Ranked[];
    devices: Ranked[];
    botsFiltered: number;
  };
  bookings: { upcoming: BookingRow[]; emailProblems: BookingRow[] };
  security: {
    posture: { key: string; pass: boolean; domain: string }[];
    events: { ts: number; type: string; severity: string; path: string | null; detail: string | null }[];
  };
  report: {
    generatedAt: string | null;
    packages: number | null;
    vulnerabilities: Record<string, number> | null;
    advisories: { name: string; severity: string; title: string }[];
    error: string | null;
  };
};

const empty = (): Counts => ({ visitors: 0, pageviews: 0, clicks: 0, bookings: 0 });

type Row = { day: string; type: string; c: number };

/** Traffic counts only real people: bot-like requests are stored with is_bot=1 and excluded here. */
export async function loadAdminData(requestUrl: string): Promise<AdminData> {
  const db = (env as Cloudflare.Env).DB;
  if (!db) throw new Error("database unavailable");
  const cfg = config();
  const now = Date.now();
  const today = dayOf(now);
  const since365 = addDays(today, -364);

  const checks = await runHealthChecks();

  const [byType, visitorRows, topPages, topClicks, sources, languages, devices, bots, events] = await Promise.all([
    db.prepare("SELECT day, type, COUNT(*) AS c FROM analytics_events WHERE is_bot=0 AND day>=?1 GROUP BY day, type").bind(since365).all<Row>(),
    db.prepare("SELECT day, COUNT(DISTINCT visitor) AS c FROM analytics_events WHERE is_bot=0 AND type='pageview' AND day>=?1 GROUP BY day").bind(since365).all<Row>(),
    db.prepare("SELECT path AS key, COUNT(*) AS n FROM analytics_events WHERE is_bot=0 AND type='pageview' AND day>=?1 GROUP BY path ORDER BY n DESC LIMIT 8").bind(addDays(today, -29)).all<{ key: string; n: number }>(),
    db.prepare("SELECT COALESCE(label,'') AS key, COUNT(*) AS n FROM analytics_events WHERE is_bot=0 AND type='click' AND day>=?1 GROUP BY label ORDER BY n DESC LIMIT 10").bind(addDays(today, -29)).all<{ key: string; n: number }>(),
    db.prepare("SELECT COALESCE(referrer,'') AS key, COUNT(*) AS n FROM analytics_events WHERE is_bot=0 AND type='pageview' AND day>=?1 GROUP BY referrer ORDER BY n DESC LIMIT 8").bind(addDays(today, -29)).all<{ key: string; n: number }>(),
    db.prepare("SELECT COALESCE(locale,'') AS key, COUNT(*) AS n FROM analytics_events WHERE is_bot=0 AND type='pageview' AND day>=?1 GROUP BY locale ORDER BY n DESC").bind(addDays(today, -29)).all<{ key: string; n: number }>(),
    db.prepare("SELECT COALESCE(device,'') AS key, COUNT(*) AS n FROM analytics_events WHERE is_bot=0 AND type='pageview' AND day>=?1 GROUP BY device ORDER BY n DESC").bind(addDays(today, -29)).all<{ key: string; n: number }>(),
    db.prepare("SELECT COUNT(*) AS c FROM analytics_events WHERE is_bot=1 AND day>=?1").bind(addDays(today, -29)).first<{ c: number }>(),
    db.prepare("SELECT ts, type, severity, path, detail FROM security_events WHERE ts>=?1 ORDER BY ts DESC LIMIT 200").bind(now - 30 * 86_400_000).all<{ ts: number; type: string; severity: string; path: string | null; detail: string | null }>(),
  ]);

  // Per-day aggregates
  const dayMap = new Map<string, Counts>();
  const slot = (d: string) => {
    if (!dayMap.has(d)) dayMap.set(d, empty());
    return dayMap.get(d)!;
  };
  for (const row of byType.results ?? []) {
    const s = slot(row.day);
    if (row.type === "pageview") s.pageviews += row.c;
    if (row.type === "click") s.clicks += row.c;
    if (row.type === "booking") s.bookings += row.c;
  }
  for (const row of visitorRows.results ?? []) slot(row.day).visitors += row.c;

  const sumDays = (pred: (d: string) => boolean): Counts => {
    const out = empty();
    for (const [d, c] of dayMap) {
      if (!pred(d)) continue;
      out.visitors += c.visitors; out.pageviews += c.pageviews; out.clicks += c.clicks; out.bookings += c.bookings;
    }
    return out;
  };

  const daily = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29)).map((day) => ({ day, ...(dayMap.get(day) ?? empty()) }));
  const thisMonday = mondayOf(today);
  const weekly = Array.from({ length: 12 }, (_, i) => addDays(thisMonday, (i - 11) * 7)).map((week) => ({
    week,
    ...sumDays((d) => d >= week && d <= addDays(week, 6)),
  }));
  const thisMonth = monthOf(today);
  const months: string[] = [];
  for (let m = thisMonth, i = 0; i < 12; i++) {
    months.unshift(m);
    m = monthOf(addDays(`${m}-01`, -1));
  }
  const monthly = months.map((month) => ({ month, ...sumDays((d) => monthOf(d) === month) }));

  // Uptime: share of saved database checks that succeeded in each window.
  const uptimeSince = async (ms: number) => {
    const row = await db
      .prepare("SELECT SUM(CASE WHEN status='ok' THEN 1 ELSE 0 END) AS ok, COUNT(*) AS total FROM health_checks WHERE check_name='database' AND status!='skipped' AND ts>=?1")
      .bind(now - ms)
      .first<{ ok: number; total: number }>();
    return row && row.total ? Math.round((row.ok / row.total) * 1000) / 10 : null;
  };
  const uptime = { d1: await uptimeSince(86_400_000), d7: await uptimeSince(7 * 86_400_000), d30: await uptimeSince(30 * 86_400_000) };

  // Bookings
  const orm = getDb();
  const upcomingRows = await orm
    .select({ id: diagnosticRequests.id, company: diagnosticRequests.company, date: diagnosticRequests.preferredDate, time: diagnosticRequests.preferredTime, status: diagnosticRequests.status, emailStatus: diagnosticRequests.emailStatus, emailError: diagnosticRequests.emailError })
    .from(diagnosticRequests)
    .where(and(gte(diagnosticRequests.preferredDate, today), inArray(diagnosticRequests.status, ["confirmed", "pending"])))
    .orderBy(diagnosticRequests.preferredDate, diagnosticRequests.preferredTime)
    .limit(25);
  const problemRows = await orm
    .select({ id: diagnosticRequests.id, company: diagnosticRequests.company, date: diagnosticRequests.preferredDate, time: diagnosticRequests.preferredTime, status: diagnosticRequests.status, emailStatus: diagnosticRequests.emailStatus, emailError: diagnosticRequests.emailError })
    .from(diagnosticRequests)
    .where(and(ne(diagnosticRequests.status, "cancelled"), or(eq(diagnosticRequests.emailStatus, "failed"), eq(diagnosticRequests.emailStatus, "not_configured"))))
    .limit(20);

  const posture = [
    { key: "https", pass: requestUrl.startsWith("https:"), domain: "" },
    { key: "headers", pass: true, domain: "" },
    { key: "cookieDomain", pass: /^[a-z0-9.-]+\.[a-z]{2,}$/.test(cfg.cookieDomain), domain: cfg.cookieDomain },
    { key: "adminPassword", pass: cfg.adminPassword.length >= 12, domain: "" },
    { key: "sessionSecret", pass: cfg.sessionSecret.length >= 32, domain: "" },
    { key: "rateLimit", pass: true, domain: "" },
    { key: "honeypot", pass: true, domain: "" },
    { key: "calendar", pass: cfg.googleConfigured, domain: "" },
  ];

  const report = reportFile as AdminData["report"];

  return {
    generatedAt: now,
    generatedLabel: formatBeirut(now),
    checks,
    uptime,
    traffic: {
      today: sumDays((d) => d === today),
      week: sumDays((d) => d >= thisMonday && d <= today),
      month: sumDays((d) => monthOf(d) === thisMonth),
      daily,
      weekly,
      monthly,
      topPages: topPages.results ?? [],
      topClicks: topClicks.results ?? [],
      sources: sources.results ?? [],
      languages: languages.results ?? [],
      devices: devices.results ?? [],
      botsFiltered: bots?.c ?? 0,
    },
    bookings: { upcoming: upcomingRows, emailProblems: problemRows },
    security: { posture, events: events.results ?? [] },
    report,
  };
}
