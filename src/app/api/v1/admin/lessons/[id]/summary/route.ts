import { requestLessonSummary } from "@/server/services/admin-courses";
import { adminRoute, parseId } from "../../../_lib/respond";

/** POST /api/v1/admin/lessons/:id/summary — queue an AI summary regeneration (202). */
export const POST = adminRoute<RouteContext<"/api/v1/admin/lessons/[id]/summary">>(async (_req, ctx, session) => {
  const id = parseId((await ctx.params).id);
  await requestLessonSummary(id, session);
  return Response.json({ status: "queued" }, { status: 202 });
});
