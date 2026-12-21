import { connection } from "next/server";
import { withAuth } from "@/server/auth/guards";
import { tutorHistoryResponse, tutorTurnResponse } from "../../_lib/handlers";

type Ctx = RouteContext<"/api/v1/tutor/[courseId]/messages">;

/**
 * GET /api/v1/tutor/:courseId/messages — the current user's conversation with
 * the tutor in this course (oldest first, last 50). Enrolled students or admins.
 */
export const GET = withAuth<Ctx>(async (_req, ctx, session) => {
  await connection();
  const { courseId } = await ctx.params;
  return tutorHistoryResponse(session, { kind: "course", courseId });
});

/**
 * POST /api/v1/tutor/:courseId/messages { message } — asks the course tutor.
 * Checks answer as JSON errors; otherwise the answer streams as NDJSON.
 */
export const POST = withAuth<Ctx>(async (req, ctx, session) => {
  await connection();
  const { courseId } = await ctx.params;
  return tutorTurnResponse(req, session, { kind: "course", courseId });
});
