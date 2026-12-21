import { uuidSchema } from "@/server/services/catalog";
import { openLesson } from "@/server/services/progress";
import { noStore, studentRoute } from "../../_lib/student-route";

/**
 * GET /api/v1/lessons/:id — lesson content + syllabus + prev/next.
 * Auth: user enrolled in the course (403 NOT_ENROLLED otherwise) or admin.
 * Side effect: upserts lesson_progress (started, last_seen_at = now) for enrolled users.
 */
export const GET = studentRoute<RouteContext<"/api/v1/lessons/[id]">>(async (_req, ctx, session) => {
  const id = uuidSchema.parse((await ctx.params).id);
  return Response.json(await openLesson(session, id), noStore);
});
