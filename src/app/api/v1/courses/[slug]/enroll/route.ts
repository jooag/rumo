import { uuidSchema } from "@/server/services/catalog";
import { enroll } from "@/server/services/progress";
import { noStore, studentRoute } from "../../../_lib/student-route";

/**
 * POST /api/v1/courses/:id/enroll — enroll the current user in a published course (idempotent).
 * Auth: user. 201 when created, 200 when already enrolled, 404 for unknown/draft courses.
 * (The segment is named [slug] because Next requires one param name per level; the value is the course id.)
 */
export const POST = studentRoute<RouteContext<"/api/v1/courses/[slug]/enroll">>(async (_req, ctx, session) => {
  const courseId = uuidSchema.parse((await ctx.params).slug);
  const result = await enroll(session, courseId);
  return Response.json({ enrollment: result }, { ...noStore, status: result.created ? 201 : 200 });
});
