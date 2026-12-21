import { moduleUpdateSchema } from "@/lib/admin-schemas";
import { deleteModule, updateModule } from "@/server/services/admin-courses";
import { adminRoute, parseBody, parseId } from "../../_lib/respond";

type Ctx = RouteContext<"/api/v1/admin/modules/[id]">;

/** PATCH /api/v1/admin/modules/:id — rename and/or move (1-based position). */
export const PATCH = adminRoute<Ctx>(async (req, ctx) => {
  const id = parseId((await ctx.params).id);
  const patch = await parseBody(req, moduleUpdateSchema);
  return Response.json({ module: await updateModule(id, patch) });
});

/** DELETE /api/v1/admin/modules/:id — deletes the module and its lessons. */
export const DELETE = adminRoute<Ctx>(async (_req, ctx) => {
  const id = parseId((await ctx.params).id);
  await deleteModule(id);
  return new Response(null, { status: 204 });
});
