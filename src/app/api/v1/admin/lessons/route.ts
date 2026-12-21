import { lessonCreateSchema } from "@/lib/admin-schemas";
import { createLesson } from "@/server/services/admin-courses";
import { adminRoute, parseBody } from "../_lib/respond";

/** POST /api/v1/admin/lessons — append a lesson to a module (AI summary regenerates async). */
export const POST = adminRoute(async (req, _ctx, session) => {
  const input = await parseBody(req, lessonCreateSchema);
  return Response.json({ lesson: await createLesson(input, session) }, { status: 201 });
});
