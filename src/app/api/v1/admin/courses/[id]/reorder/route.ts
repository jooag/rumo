import { reorderSchema } from "@/lib/admin-schemas";
import { getCourseTree, reorderCourse } from "@/server/services/admin-courses";
import { adminRoute, parseBody, parseId } from "../../../_lib/respond";

/**
 * PATCH /api/v1/admin/courses/:id/reorder
 * Body: { modules: [{ id, lessonIds: [...] }, ...] } — full ordering of modules and their lessons.
 */
export const PATCH = adminRoute<RouteContext<"/api/v1/admin/courses/[id]/reorder">>(async (req, ctx, session) => {
  const id = parseId((await ctx.params).id);
  const input = await parseBody(req, reorderSchema);
  await reorderCourse(id, input, session);
  return Response.json({ course: await getCourseTree(id, session) });
});
