import "server-only";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { ZodError } from "zod";
import type { UserRole } from "@/server/db/schema";
import { auth, type AuthSession } from "./auth";

export type { AuthSession, AuthUser } from "./auth";

export type AuthErrorCode = "UNAUTHENTICATED" | "FORBIDDEN";

/** Thrown by requireUser/requireRole; maps to 401 / 403. */
export class AuthError extends Error {
  readonly status: 401 | 403;
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message?: string) {
    super(message ?? (code === "UNAUTHENTICATED" ? "Autenticação necessária." : "Acesso negado."));
    this.name = "AuthError";
    this.code = code;
    this.status = code === "UNAUTHENTICATED" ? 401 : 403;
  }
}

export type ErrorBody = { error: { code: string; message: string } };

/**
 * Current session from the request cookies (validated against Postgres),
 * or null. Memoized per request.
 */
export const getSession = cache(async (): Promise<AuthSession | null> => {
  return auth.api.getSession({ headers: await headers() });
});

function hasRole(session: AuthSession, role: UserRole | readonly UserRole[]): boolean {
  const allowed: readonly UserRole[] = typeof role === "string" ? [role] : role;
  return allowed.includes(session.user.role as UserRole);
}

// ─── Route handlers / server actions ────────────────────────────────────────

/** Throws AuthError(401) when there is no valid session. */
export async function requireUser(): Promise<AuthSession> {
  const session = await getSession();
  if (!session) throw new AuthError("UNAUTHENTICATED");
  return session;
}

/** Throws AuthError(401) when unauthenticated, AuthError(403) when the role does not match. */
export async function requireRole(role: UserRole | readonly UserRole[]): Promise<AuthSession> {
  const session = await requireUser();
  if (!hasRole(session, role)) throw new AuthError("FORBIDDEN");
  return session;
}

export function errorResponse(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } } satisfies ErrorBody, { status });
}

/**
 * Maps a thrown error to a JSON response `{ error: { code, message } }`.
 * AuthError → 401/403, ZodError → 400, anything else → 500 (details logged, not leaked).
 */
export function toErrorResponse(err: unknown): Response {
  // Next's own control-flow errors (e.g. a request-time API interrupted while a
  // GET handler is prerendered at build time) must reach Next, not become a 500.
  unstable_rethrow(err);
  if (err instanceof AuthError) return errorResponse(err.status, err.code, err.message);
  if (err instanceof ZodError) {
    return errorResponse(400, "VALIDATION_ERROR", err.issues[0]?.message ?? "Dados inválidos.");
  }
  console.error("[api] unhandled error", err);
  return errorResponse(500, "INTERNAL_ERROR", "Erro interno.");
}

type WithAuthOptions = { role?: UserRole | readonly UserRole[] };

/**
 * Wraps a route handler: resolves the session (401/403 otherwise) and converts
 * thrown errors with toErrorResponse.
 *
 * export const GET = withAuth(async (req, ctx, session) => Response.json(...), { role: "admin" });
 */
export function withAuth<Ctx = unknown>(
  handler: (req: Request, ctx: Ctx, session: AuthSession) => Promise<Response>,
  options: WithAuthOptions = {},
): (req: Request, ctx: Ctx) => Promise<Response> {
  return async (req, ctx) => {
    try {
      const session = options.role ? await requireRole(options.role) : await requireUser();
      return await handler(req, ctx, session);
    } catch (err) {
      return toErrorResponse(err);
    }
  };
}

// ─── Server components / pages ──────────────────────────────────────────────

/** Redirects to /login when unauthenticated. */
export async function requirePageUser(): Promise<AuthSession> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

/** Redirects to /login when unauthenticated, to / when the role does not match. */
export async function requirePageRole(role: UserRole | readonly UserRole[]): Promise<AuthSession> {
  const session = await requirePageUser();
  if (!hasRole(session, role)) redirect("/");
  return session;
}

/** Where a user lands after login. */
export function homePathFor(role: UserRole | string | null | undefined): string {
  return role === "admin" ? "/admin" : "/inicio";
}
