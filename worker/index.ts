import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import { LANG_COOKIE, readCookie, serializeCookie } from "../lib/cookies";
import { securityHeaders } from "../lib/security";

type Locale = "en" | "ar";
const LOCALE_PREFIX = /^\/(en|ar)(\/.*)?$/;
/** Routes that are never localized. */
const UNLOCALIZED = /^\/(api|admin)(\/|$)/;

function preferredLocale(request: Request): Locale {
  const cookie = readCookie(request.headers.get("cookie"), LANG_COOKIE);
  if (cookie === "ar" || cookie === "en") return cookie;
  return (request.headers.get("accept-language") ?? "").toLowerCase().startsWith("ar") ? "ar" : "en";
}

type Routed =
  | { kind: "redirect"; location: string }
  | { kind: "pass"; request: Request; cookieLocale: Locale | null };

/**
 * /en/... and /ar/... are served by the same app: the prefix is removed before rendering and the locale is
 * passed to the app in the x-sn-locale header. Unprefixed page URLs redirect to the visitor's language.
 */
function route(request: Request): Routed {
  const url = new URL(request.url);
  const match = url.pathname.match(LOCALE_PREFIX);
  const isPage = request.method === "GET" || request.method === "HEAD";
  let locale: Locale;
  let path: string;

  if (match) {
    locale = match[1] as Locale;
    path = match[2] || "/";
  } else if (UNLOCALIZED.test(url.pathname)) {
    locale = "en";
    path = url.pathname;
  } else if (isPage && !/\.[a-z0-9]+$/i.test(url.pathname)) {
    locale = preferredLocale(request);
    return { kind: "redirect", location: `/${locale}${url.pathname === "/" ? "" : url.pathname}${url.search}` };
  } else {
    locale = preferredLocale(request);
    path = url.pathname;
  }

  const target = new URL(request.url);
  target.pathname = path;
  const forwarded = new Request(target.toString(), request);
  // Always overwrite: a visitor cannot choose the locale the app sees by sending these headers.
  forwarded.headers.set("x-sn-locale", locale);
  forwarded.headers.set("x-sn-path", path);
  return { kind: "pass", request: forwarded, cookieLocale: match && isPage ? locale : null };
}

function isHttps(request: Request) {
  return new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
}

function finish(response: Response, request: Request, cookieLocale: Locale | null) {
  const out = new Response(response.body, response);
  for (const [name, value] of Object.entries(securityHeaders(isHttps(request)))) {
    if (!out.headers.has(name)) out.headers.set(name, value);
  }
  if (cookieLocale) {
    out.headers.append("Set-Cookie", serializeCookie(request, LANG_COOKIE, cookieLocale, { maxAge: 60 * 60 * 24 * 365 }));
  }
  return out;
}

const worker = {
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }

    const routed = route(request);
    if (routed.kind === "redirect") {
      return finish(
        new Response(null, {
          status: 302,
          headers: { Location: routed.location, Vary: "Accept-Language, Cookie", "Cache-Control": "no-store" },
        }),
        request,
        null,
      );
    }
    return runWithConnectorBinding(binding, async () =>
      finish(await handler.fetch(routed.request, env, ctx), request, routed.cookieLocale),
    );
  },
};

export default worker;
