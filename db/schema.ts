import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, index, uniqueIndex } from "drizzle-orm/sqlite-core";

/** Diagnostic-session bookings. One active booking per date + time (enforced by a partial unique index). */
export const diagnosticRequests = sqliteTable(
  "diagnostic_requests",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    company: text("company").notNull(),
    phone: text("phone"),
    stage: text("stage").notNull(),
    focus: text("focus").notNull(),
    /** Beirut date, YYYY-MM-DD */
    preferredDate: text("preferred_date").notNull(),
    /** Beirut start time, HH:00 */
    preferredTime: text("preferred_time").notNull(),
    message: text("message").notNull(),
    /** confirmed | pending (calendar not connected) | cancelled */
    status: text("status").notNull().default("pending"),
    createdAt: integer("created_at").notNull(),
    locale: text("locale").notNull().default("en"),
    /** Session start as UTC milliseconds */
    slotStart: integer("slot_start"),
    calendarEventId: text("calendar_event_id"),
    /** sent | failed | not_configured | pending */
    emailStatus: text("email_status").notNull().default("pending"),
    emailError: text("email_error"),
  },
  (t) => [
    uniqueIndex("uniq_active_slot")
      .on(t.preferredDate, t.preferredTime)
      .where(sql`${t.status} in ('confirmed','pending')`),
    index("idx_requests_date").on(t.preferredDate),
  ],
);

/** Anonymous visit statistics. No IP address and no raw user agent are stored. */
export const analyticsEvents = sqliteTable(
  "analytics_events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    ts: integer("ts").notNull(),
    /** Beirut day, YYYY-MM-DD */
    day: text("day").notNull(),
    /** pageview | click | booking */
    type: text("type").notNull(),
    path: text("path").notNull(),
    label: text("label"),
    locale: text("locale"),
    /** daily anonymous code */
    visitor: text("visitor"),
    referrer: text("referrer"),
    device: text("device"),
    country: text("country"),
    isBot: integer("is_bot").notNull().default(0),
  },
  (t) => [index("idx_analytics_day").on(t.day, t.type), index("idx_analytics_ts").on(t.ts)],
);

export const securityEvents = sqliteTable(
  "security_events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    ts: integer("ts").notNull(),
    type: text("type").notNull(),
    severity: text("severity").notNull(),
    actor: text("actor"),
    path: text("path"),
    detail: text("detail"),
  },
  (t) => [index("idx_security_ts").on(t.ts)],
);

export const rateLimits = sqliteTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: integer("window_start").notNull(),
  count: integer("count").notNull(),
});

export const healthChecks = sqliteTable(
  "health_checks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    ts: integer("ts").notNull(),
    /** app | database | calendar | email */
    check: text("check_name").notNull(),
    /** ok | fail | skipped */
    status: text("status").notNull(),
    latencyMs: integer("latency_ms"),
    detail: text("detail"),
  },
  (t) => [index("idx_health_ts").on(t.ts, t.check)],
);
