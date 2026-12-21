import { connection } from "next/server";
import { withAuth } from "@/server/auth/guards";
import { parseDashboardTrack, refreshDashboard } from "@/server/services/dashboard";

/**
 * POST /api/v1/admin/dashboard/refresh[?track=…] — admin only.
 * Drops every cached dashboard metric, recomputes the requested scope and returns it.
 */
export const POST = withAuth(
  async (req) => {
    await connection();
    const track = parseDashboardTrack(new URL(req.url).searchParams.get("track"));
    const data = await refreshDashboard(track);
    return Response.json(data, {
      headers: { "Cache-Control": "private, no-store" },
    });
  },
  { role: "admin" },
);
