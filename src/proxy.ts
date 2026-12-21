import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * UX-only fast path: a visitor with no session cookie at all gets a real
 * HTTP 307 to /login before any rendering. This is NOT the security boundary:
 * the cookie is only checked for presence. Every page and API handler still
 * validates the session and role on the server (src/server/auth/guards.ts).
 */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  const login = new URL("/login", request.url);
  const { pathname, search } = request.nextUrl;
  if (pathname !== "/") login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  // Pages that always require a session. APIs answer 401 themselves.
  matcher: [
    "/",
    "/inicio/:path*",
    "/trilhas/:path*",
    "/cursos/:path*",
    "/certificados/:path*",
    "/perfil/:path*",
    "/admin/:path*",
  ],
};
