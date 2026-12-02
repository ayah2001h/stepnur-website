declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;

    // ---- Runtime configuration (set as secrets / variables on the host) ----
    /** Public site origin, e.g. https://www.example.com */
    SITE_URL?: string;
    /** Domain the cookies are bound to, e.g. example.com (leave empty for host-only cookies) */
    COOKIE_DOMAIN?: string;
    /** Password for the /admin monitoring page (min. 12 characters) */
    ADMIN_PASSWORD?: string;
    /** Random string (32+ chars) used to sign admin sessions and anonymise visitors */
    SESSION_SECRET?: string;
    /** Google OAuth client used for Calendar + Gmail */
    GOOGLE_CLIENT_ID?: string;
    GOOGLE_CLIENT_SECRET?: string;
    GOOGLE_REFRESH_TOKEN?: string;
    /** Calendar that holds the bookings, e.g. stepnurconsultancy@gmail.com */
    GOOGLE_CALENDAR_ID?: string;
    /** Mailbox that receives booking notifications (defaults to the calendar id) */
    OWNER_EMAIL?: string;
    /** Language of the owner notification email: en | ar (default en) */
    OWNER_LOCALE?: string;
    /** Display name used in the From header */
    MAIL_FROM_NAME?: string;
    /** Test hooks: override the Google endpoints (never set in production) */
    GOOGLE_API_BASE?: string;
    GOOGLE_OAUTH_URL?: string;
  }
}
