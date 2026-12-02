import { env } from "cloudflare:workers";
import { config } from "./config";
import { accessToken, freeBusy } from "./google";

export type CheckName = "app" | "database" | "calendar" | "email";
export type CheckStatus = "ok" | "fail" | "skipped";
export type CheckResult = { check: CheckName; status: CheckStatus; latencyMs: number | null; detail: string | null };

async function timed(fn: () => Promise<string | void>): Promise<{ status: CheckStatus; latencyMs: number; detail: string | null }> {
  const started = Date.now();
  try {
    const detail = await fn();
    return { status: "ok", latencyMs: Date.now() - started, detail: detail ?? null };
  } catch (e) {
    return { status: "fail", latencyMs: Date.now() - started, detail: String((e as Error).message ?? e).slice(0, 200) };
  }
}

/** Run live checks and store them so uptime can be computed over time. */
export async function runHealthChecks(): Promise<CheckResult[]> {
  const db = (env as Cloudflare.Env).DB;
  const cfg = config();
  const results: CheckResult[] = [{ check: "app", status: "ok", latencyMs: 0, detail: null }];

  results.push({
    check: "database",
    ...(db ? await timed(async () => { await db.prepare("SELECT 1").first(); }) : { status: "fail" as const, latencyMs: null, detail: "DB binding missing" }),
  });

  if (!cfg.googleConfigured) {
    results.push({ check: "calendar", status: "skipped", latencyMs: null, detail: "not configured" });
    results.push({ check: "email", status: "skipped", latencyMs: null, detail: "not configured" });
  } else {
    results.push({ check: "calendar", ...(await timed(async () => { const now = Date.now(); await freeBusy(now, now + 3_600_000); })) });
    results.push({
      check: "email",
      ...(await timed(async () => {
        const { scope } = await accessToken();
        if (!scope.includes("gmail.send")) throw new Error("token lacks gmail.send scope");
      })),
    });
  }

  if (db) {
    try {
      const ts = Date.now();
      await db.batch(
        results.map((r) =>
          db.prepare("INSERT INTO health_checks (ts, check_name, status, latency_ms, detail) VALUES (?1, ?2, ?3, ?4, ?5)").bind(ts, r.check, r.status, r.latencyMs, r.detail),
        ),
      );
      // retention
      await db.batch([
        db.prepare("DELETE FROM health_checks WHERE ts < ?1").bind(ts - 90 * 86_400_000),
        db.prepare("DELETE FROM analytics_events WHERE ts < ?1").bind(ts - 400 * 86_400_000),
        db.prepare("DELETE FROM security_events WHERE ts < ?1").bind(ts - 400 * 86_400_000),
        db.prepare("DELETE FROM rate_limits WHERE window_start < ?1").bind(Math.floor(ts / 1000) - 86_400),
      ]);
    } catch {
      /* ignore */
    }
  }
  return results;
}
