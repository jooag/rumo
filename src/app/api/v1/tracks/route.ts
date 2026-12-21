import { listTracks } from "@/server/services/catalog";
import { noStore, studentRoute } from "../_lib/student-route";

/** GET /api/v1/tracks — the three tracks with their ordered published courses and my progress. Auth: user. */
export const GET = studentRoute(async (_req, _ctx, session) => {
  return Response.json({ tracks: await listTracks(session.user.id) }, noStore);
});
