import { courseUpdateSchema } from "@/lib/admin-schemas";
import { errorResponse } from "@/server/auth/guards";
import { deleteCourse, getCourseTree, updateCourse } from "@/server/services/admin-courses";
import { adminRoute, noStore, parseBody, parseId } from "../../_lib/respond";

type Ctx = RouteContext<"/api/v1/admin/courses/[id]">;

/** GET /api/v1/admin/courses/:id — course with its full module/lesson tree. */
export const GET = adminRoute<Ctx>(async (_req, ctx, session) => {
  const id = parseId((await ctx.params).id);
  const course = await getCourseTree(id, session);
  if (!course) return errorResponse(404, "NOT_FOUND", "Curso não encontrado.");
  return Response.json({ course }, noStore);
});

/** PATCH /api/v1/admin/courses/:id — details, track, starter questions, publish/unpublish. */
export const PATCH = adminRoute<Ctx>(async (req, ctx, session) => {
  const id = parseId((await ctx.params).id);
  const patch = await parseBody(req, courseUpdateSchema);
  return Response.json({ course: await updateCourse(id, patch, session) });
});

/** DELETE /api/v1/admin/courses/:id?confirm=<slug> — deletes the course and its curriculum. */
export const DELETE = adminRoute<Ctx>(async (req, ctx, session) => {
  const id = parseId((await ctx.params).id);
  await deleteCourse(id, new URL(req.url).searchParams.get("confirm"), session);
  return new Response(null, { status: 204 });
});
