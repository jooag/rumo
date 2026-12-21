import { moduleCreateSchema } from "@/lib/admin-schemas";
import { createModule } from "@/server/services/admin-courses";
import { adminRoute, parseBody } from "../_lib/respond";

/** POST /api/v1/admin/modules — append a module to a course. */
export const POST = adminRoute(async (req, _ctx, session) => {
  const { courseId, title } = await parseBody(req, moduleCreateSchema);
  return Response.json({ module: await createModule(courseId, title, session) }, { status: 201 });
});
