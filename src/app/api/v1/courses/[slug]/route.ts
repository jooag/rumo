import { getCourseDetail, slugSchema, StudentError } from "@/server/services/catalog";
import { noStore, studentRoute } from "../../_lib/student-route";

/**
 * GET /api/v1/courses/:slug — course overview + syllabus (modules → lessons, no lesson bodies)
 * + my progress. Auth: user. Students see published courses only; admins may preview drafts.
 */
export const GET = studentRoute<RouteContext<"/api/v1/courses/[slug]">>(async (_req, ctx, session) => {
  const slug = slugSchema.parse((await ctx.params).slug);
  const course = await getCourseDetail(session.user.id, slug, {
    includeDrafts: session.user.role === "admin",
  });
  if (!course) throw new StudentError(404, "NOT_FOUND", "Curso não encontrado.");
  return Response.json({ course }, noStore);
});
