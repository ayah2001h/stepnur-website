CREATE TABLE `analytics_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`ts` integer NOT NULL,
	`day` text NOT NULL,
	`type` text NOT NULL,
	`path` text NOT NULL,
	`label` text,
	`locale` text,
	`visitor` text,
	`referrer` text,
	`device` text,
	`country` text,
	`is_bot` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_analytics_day` ON `analytics_events` (`day`,`type`);--> statement-breakpoint
CREATE INDEX `idx_analytics_ts` ON `analytics_events` (`ts`);--> statement-breakpoint
CREATE TABLE `health_checks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`ts` integer NOT NULL,
	`check_name` text NOT NULL,
	`status` text NOT NULL,
	`latency_ms` integer,
	`detail` text
);
--> statement-breakpoint
CREATE INDEX `idx_health_ts` ON `health_checks` (`ts`,`check_name`);--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`window_start` integer NOT NULL,
	`count` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `security_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`ts` integer NOT NULL,
	`type` text NOT NULL,
	`severity` text NOT NULL,
	`actor` text,
	`path` text,
	`detail` text
);
--> statement-breakpoint
CREATE INDEX `idx_security_ts` ON `security_events` (`ts`);--> statement-breakpoint
ALTER TABLE `diagnostic_requests` ADD `locale` text DEFAULT 'en' NOT NULL;--> statement-breakpoint
ALTER TABLE `diagnostic_requests` ADD `slot_start` integer;--> statement-breakpoint
ALTER TABLE `diagnostic_requests` ADD `calendar_event_id` text;--> statement-breakpoint
ALTER TABLE `diagnostic_requests` ADD `email_status` text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE `diagnostic_requests` ADD `email_error` text;--> statement-breakpoint
CREATE UNIQUE INDEX `uniq_active_slot` ON `diagnostic_requests` (`preferred_date`,`preferred_time`) WHERE "diagnostic_requests"."status" in ('confirmed','pending');--> statement-breakpoint
CREATE INDEX `idx_requests_date` ON `diagnostic_requests` (`preferred_date`);