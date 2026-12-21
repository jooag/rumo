import { studentsQuerySchema } from "@/lib/admin-schemas";
import { listStudents } from "@/server/services/admin-students";
import { adminRoute, noStore } from "../_lib/respond";

/** GET /api/v1/admin/students?q=&page=&pageSize= — paginated student list with activity. */
export const GET = adminRoute(async (req) => {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const query = studentsQuerySchema.parse(params);
  return Response.json(await listStudents(query), noStore);
});
