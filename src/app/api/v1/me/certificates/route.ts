import { listMyCertificates } from "@/server/services/progress";
import { noStore, studentRoute } from "../../_lib/student-route";

/** GET /api/v1/me/certificates — my certificates. Auth: user (own data only). */
export const GET = studentRoute(async (_req, _ctx, session) => {
  return Response.json({ certificates: await listMyCertificates(session.user.id) }, noStore);
});
