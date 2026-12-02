import { monthAvailability } from "@/lib/booking";
import { json } from "@/lib/http";
import { anonymousId, rateLimit, logSecurity } from "@/lib/security";

/** GET /api/availability?month=YYYY-MM — free and booked one-hour slots (Mon–Fri, 9:00–18:00 Beirut). */
export async function GET(request: Request) {
  const limit = await rateLimit("avail:" + (await anonymousId(request)), 90, 60);
  if (!limit.allowed) {
    if (limit.count === 91) await logSecurity("rate_limited", "low", request, "availability");
    return json({ error: "rate_limited" }, 429, { "Retry-After": "60" });
  }
  try {
    const month = new URL(request.url).searchParams.get("month") ?? undefined;
    return json(await monthAvailability(month));
  } catch {
    // The calendar is configured but unreachable: never show slots as free without checking.
    return json({ error: "unavailable" }, 503);
  }
}
