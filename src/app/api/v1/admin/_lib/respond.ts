import "server-only";
import { z } from "zod";
import { errorResponse, requireRole, toErrorResponse, type AuthSession } from "@/server/auth/guards";
import { AdminError } from "@/server/services/admin-courses";

/**
 * Shared plumbing for /api/v1/admin/* handlers: every handler checks requireRole("admin")
 * itself (never relying on the proxy), then maps domain/validation errors to JSON.
 */
export function adminRoute<Ctx = unknown>(
  handler: (req: Request, ctx: Ctx, session: AuthSession) => Promise<Response>,
): (req: Request, ctx: Ctx) => Promise<Response> {
  return async (req, ctx) => {
    try {
      const session = await requireRole("admin");
      return await handler(req, ctx, session);
    } catch (err) {
      if (err instanceof AdminError) {
        const status =
          err.code === "NOT_FOUND" ? 404 : err.code === "CONFLICT" ? 409 : err.code === "DEMO_READ_ONLY" ? 403 : 400;
        return errorResponse(status, err.code === "INVALID" ? "VALIDATION_ERROR" : err.code, err.message);
      }
      return toErrorResponse(err);
    }
  };
}

const uuid = z.uuid("Identificador inválido.");

/** Validates a route id param (400 on malformed ids instead of a DB error). */
export function parseId(id: string): string {
  return uuid.parse(id);
}

/** Parses a JSON body (400 on invalid JSON) and validates it with the schema. */
export async function parseBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.output<S>> {
  let data: unknown;
  try {
    data = await req.json();
  } catch {
    throw new AdminError("INVALID", "Corpo da requisição precisa ser JSON válido.");
  }
  return schema.parse(data);
}

export const noStore = { headers: { "Cache-Control": "no-store" } } as const;
