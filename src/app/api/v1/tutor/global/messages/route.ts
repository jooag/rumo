import { connection } from "next/server";
import { withAuth } from "@/server/auth/guards";
import { tutorHistoryResponse, tutorTurnResponse } from "../../_lib/handlers";

/**
 * Global tutor ("Pergunte sobre seus cursos"): scope = every published course
 * the student is enrolled in (admins: all published courses). Always the routed
 * tier. 403 NO_ENROLLMENTS when the student has no course yet.
 * A static segment, so it wins over /tutor/[courseId]/messages.
 */

/** GET /api/v1/tutor/global/messages — the global tutor conversation (last 50). */
export const GET = withAuth(async (_req, _ctx, session) => {
  await connection();
  return tutorHistoryResponse(session, { kind: "global" });
});

/** POST /api/v1/tutor/global/messages { message } — asks across all enrolled courses (NDJSON stream). */
export const POST = withAuth(async (req, _ctx, session) => {
  await connection();
  return tutorTurnResponse(req, session, { kind: "global" });
});
