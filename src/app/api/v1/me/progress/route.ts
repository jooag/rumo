import { getMyProgress } from "@/server/services/progress";
import { noStore, studentRoute } from "../../_lib/student-route";

/** GET /api/v1/me/progress — continue-where-left-off, enrolled courses, track progress, stats. Auth: user (own data only). */
export const GET = studentRoute(async (_req, _ctx, session) => {
  return Response.json(await getMyProgress(session.user.id), noStore);
});
