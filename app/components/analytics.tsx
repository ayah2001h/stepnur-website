"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

function send(payload: Record<string, string | undefined>) {
  try {
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon?.("/api/collect", new Blob([body], { type: "application/json" }))) return;
    void fetch("/api/collect", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true });
  } catch {
    /* statistics must never break the page */
  }
}

/** Anonymous page-view and click statistics (no cookies, no IP stored). Sent by the page script, so bots that do not run JavaScript are never counted. */
export function Analytics() {
  const pathname = usePathname();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || last.current === pathname) return;
    const first = last.current === null;
    last.current = pathname;
    send({ type: "pageview", path: pathname, referrer: first ? document.referrer : undefined });
  }, [pathname]);

  useEffect(() => {
    let lastClick = 0;
    const onClick = (event: MouseEvent) => {
      const el = (event.target as Element | null)?.closest<HTMLElement>("[data-track], a[href]");
      if (!el) return;
      const now = Date.now();
      if (now - lastClick < 400) return;
      lastClick = now;
      let label = el.dataset.track;
      if (!label && el instanceof HTMLAnchorElement) {
        try {
          const url = new URL(el.href, location.href);
          label = url.origin === location.origin ? "link:" + url.pathname : "external:" + url.hostname;
        } catch { return; }
      }
      if (label) send({ type: "click", path: location.pathname, label });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return null;
}
