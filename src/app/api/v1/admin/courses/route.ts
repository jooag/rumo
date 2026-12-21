import { courseCreateSchema } from "@/lib/admin-schemas";
import { createCourse, listCourses } from "@/server/services/admin-courses";
import { adminRoute, noStore, parseBody } from "../_lib/respond";

/** GET /api/v1/admin/courses — every course (drafts included) with counters. */
export const GET = adminRoute(async (_req, _ctx, session) => {
  return Response.json({ courses: await listCourses(session) }, noStore);
});

/** POST /api/v1/admin/courses — create a draft course. */
export const POST = adminRoute(async (req, _ctx, session) => {
  const input = await parseBody(req, courseCreateSchema);
  const course = await createCourse(input, session.user.id);
  return Response.json({ course }, { status: 201 });
});
