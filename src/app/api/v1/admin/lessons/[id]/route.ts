import { lessonUpdateSchema } from "@/lib/admin-schemas";
import { deleteLesson, updateLesson } from "@/server/services/admin-courses";
import { adminRoute, parseBody, parseId } from "../../_lib/respond";

type Ctx = RouteContext<"/api/v1/admin/lessons/[id]">;

/** PATCH /api/v1/admin/lessons/:id — edit content/type/video/duration, or move (moduleId, position). */
export const PATCH = adminRoute<Ctx>(async (req, ctx, session) => {
  const id = parseId((await ctx.params).id);
  const patch = await parseBody(req, lessonUpdateSchema);
  return Response.json({ lesson: await updateLesson(id, patch, session) });
});

/** DELETE /api/v1/admin/lessons/:id */
export const DELETE = adminRoute<Ctx>(async (_req, ctx, session) => {
  const id = parseId((await ctx.params).id);
  await deleteLesson(id, session);
  return new Response(null, { status: 204 });
});
