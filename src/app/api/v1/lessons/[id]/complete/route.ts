import { uuidSchema } from "@/server/services/catalog";
import { completeLesson } from "@/server/services/progress";
import { noStore, studentRoute } from "../../../_lib/student-route";

/**
 * POST /api/v1/lessons/:id/complete — mark a lesson completed (idempotent). Completing the last
 * lesson sets enrollments.completed_at and issues a certificate.
 * Auth: user enrolled in the course (403 otherwise; 409 for a non-enrolled admin).
 */
export const POST = studentRoute<RouteContext<"/api/v1/lessons/[id]/complete">>(async (_req, ctx, session) => {
  const id = uuidSchema.parse((await ctx.params).id);
  return Response.json(await completeLesson(session, id), noStore);
});
