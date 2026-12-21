import { getTrackBySlug, slugSchema, StudentError } from "@/server/services/catalog";
import { noStore, studentRoute } from "../../_lib/student-route";

/** GET /api/v1/tracks/:slug — one track with its ordered published courses. Auth: user. */
export const GET = studentRoute<RouteContext<"/api/v1/tracks/[slug]">>(async (_req, ctx, session) => {
  const slug = slugSchema.parse((await ctx.params).slug);
  const track = await getTrackBySlug(session.user.id, slug);
  if (!track) throw new StudentError(404, "NOT_FOUND", "Trilha não encontrada.");
  return Response.json({ track }, noStore);
});
