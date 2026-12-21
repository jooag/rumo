import "server-only";
import { errorResponse, toErrorResponse, withAuth, type AuthSession } from "@/server/auth/guards";
import { StudentError } from "@/server/services/catalog";

/**
 * withAuth (401 without a session) + mapping of StudentError (404/403/409)
 * to `{ error: { code, message } }`. Authorization beyond "signed in"
 * (enrollment, published status) is enforced in the services.
 */
export function studentRoute<Ctx>(
  handler: (req: Request, ctx: Ctx, session: AuthSession) => Promise<Response>,
) {
  return withAuth<Ctx>(async (req, ctx, session) => {
    try {
      return await handler(req, ctx, session);
    } catch (err) {
      if (err instanceof StudentError) return errorResponse(err.status, err.code, err.message);
      return toErrorResponse(err);
    }
  });
}

export const noStore = { headers: { "Cache-Control": "private, no-store" } } as const;
