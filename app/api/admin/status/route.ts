import { adminEnabled, isAdminRequest } from "@/lib/admin-auth";
import { loadAdminData } from "@/lib/admin-data";
import { json } from "@/lib/http";

/** GET /api/admin/status — everything the monitoring page shows. Owner session required. */
export async function GET(request: Request) {
  if (!adminEnabled()) return json({ error: "not_configured" }, 503);
  if (!(await isAdminRequest(request.headers.get("cookie")))) return json({ error: "unauthorized" }, 401);
  try {
    return json(await loadAdminData(request.url));
  } catch {
    return json({ error: "failed" }, 500);
  }
}
