import { connection } from "next/server";
import { withAuth } from "@/server/auth/guards";
import { getDashboard, parseDashboardTrack } from "@/server/services/dashboard";

/**
 * GET /api/v1/admin/dashboard[?track=flow|focus|mastery] — admin only.
 * Every metric is served from Redis (dashboard:v1:<metric>:<scope>[:<locale>], TTL 5 min) or computed in SQL on miss.
 * `updatedAt` tells when the oldest metric in the response was computed.
 */
export const GET = withAuth(
  async (req) => {
    await connection();
    const track = parseDashboardTrack(new URL(req.url).searchParams.get("track"));
    const data = await getDashboard(track);
    return Response.json(data, {
      headers: { "Cache-Control": "private, no-store" },
    });
  },
  { role: "admin" },
);
