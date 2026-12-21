import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

import { isLocale, LOCALE_COOKIE, negotiateLocale, type Locale } from "@/i18n/config";

const ONE_YEAR = 60 * 60 * 24 * 365;
/**
 * Set on our own locale rewrite. The proxy also runs for the rewritten
 * /{lang}/... request, which must be served, not redirected again. A client
 * sending it only skips the /en → / redirect (harmless).
 */
const REWRITTEN = "x-rumo-locale";

/** Pages that always require a session (APIs answer 401 themselves). */
const GATED = ["/inicio", "/trilhas", "/cursos", "/certificados", "/perfil", "/admin"];
const isGated = (path: string) => path === "/" || GATED.some((p) => path === p || path.startsWith(`${p}/`));

/**
 * 1. Locale links: /en/... and /pt/... set the language cookie and redirect to
 *    the unprefixed URL, so a shared link like rumo.josephik.com/en opens in
 *    English while app URLs stay the same in both languages.
 * 2. UX-only session fast path: a visitor with no session cookie at all gets a
 *    real 307 to /login on gated pages. NOT the security boundary (the cookie
 *    is only checked for presence): every page and API handler validates the
 *    session and role on the server (src/server/auth/guards.ts).
 * 3. Locale rewrite: /x is served by app/[lang]/x, with lang from the cookie,
 *    else Accept-Language. The rewrite is internal; the URL does not change.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const prefix = pathname.split("/")[1];
  if (isLocale(prefix) && request.headers.get(REWRITTEN) === prefix) return NextResponse.next();
  if (isLocale(prefix)) {
    const rest = pathname.slice(prefix.length + 1) || "/";
    const res = NextResponse.redirect(new URL(rest + search, request.url));
    res.cookies.set(LOCALE_COOKIE, prefix, { path: "/", maxAge: ONE_YEAR, sameSite: "lax" });
    return res;
  }

  if (isGated(pathname) && !getSessionCookie(request)) {
    const login = new URL("/login", request.url);
    if (pathname !== "/") login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }

  const cookie = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale: Locale = isLocale(cookie) ? cookie : negotiateLocale(request.headers.get("accept-language"));
  const headers = new Headers(request.headers);
  headers.set(REWRITTEN, locale);
  return NextResponse.rewrite(new URL(`/${locale}${pathname === "/" ? "" : pathname}${search}`, request.url), {
    request: { headers },
  });
}

export const config = {
  // Every page; not APIs, Next internals or files with an extension.
  matcher: ["/((?!api/|_next/|.*\\.[a-zA-Z0-9]+$).*)"],
};
