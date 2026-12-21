import { courseFiltersSchema, listCourses } from "@/server/services/catalog";
import { noStore, studentRoute } from "../_lib/student-route";

/** GET /api/v1/courses?q=&track=&level= — published courses only, with my progress. Auth: user. */
export const GET = studentRoute(async (req, _ctx, session) => {
  const sp = new URL(req.url).searchParams;
  const filters = courseFiltersSchema.parse({
    q: sp.get("q") ?? undefined,
    track: sp.get("track") ?? undefined,
    level: sp.get("level") ?? undefined,
  });
  return Response.json({ courses: await listCourses(session.user.id, filters) }, noStore);
});
