import { ADMIN_COOKIE, clearCookie } from "@/lib/cookies";
import { json } from "@/lib/http";

export async function POST(request: Request) {
  return json({ ok: true }, 200, { "Set-Cookie": clearCookie(request, ADMIN_COOKIE) });
}
