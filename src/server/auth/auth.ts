import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { rateLimit, resetRateLimit } from "@/server/cache/rate-limit";
import { db } from "@/server/db";
import * as schema from "@/server/db/schema";
import { env } from "@/server/env";

const isProd = env.NODE_ENV === "production";

/**
 * Redis-backed brute-force protection, per client IP + e-mail (SPEC M1).
 * Fails open: if Redis is down, login keeps working (and Better Auth's
 * built-in limiter still applies in production).
 */
const AUTH_LIMITS: Record<string, { limit: number; windowSeconds: number }> = {
  "/sign-in/email": { limit: 5, windowSeconds: 60 },
  "/sign-up/email": { limit: 3, windowSeconds: 600 },
};

/**
 * Client IP for rate limiting. Only `X-Real-IP` is trusted: in production Caddy
 * always overwrites it with the real visitor IP (taken from Cloudflare's
 * CF-Connecting-IP, accepted only from Cloudflare's ranges). `X-Forwarded-For`
 * is NOT used because Cloudflare appends to a client-supplied value, so its
 * first hop can be spoofed to dodge the limit. Locally there is no proxy: "local".
 */
function clientIp(headers: Headers | undefined): string {
  return headers?.get("x-real-ip")?.trim() || "local";
}

function authLimitKey(path: string, headers: Headers | undefined, body: unknown): string {
  const raw = (body as { email?: unknown } | undefined)?.email;
  const email = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return `auth:rl:${path}:${clientIp(headers)}:${email}`;
}

export const auth = betterAuth({
  appName: "Rumo",
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
    requireEmailVerification: false,
  },
  user: {
    additionalFields: {
      role: {
        type: ["admin", "student"],
        required: true,
        defaultValue: "student",
        // Never accepted from sign-up / update-user request bodies.
        input: false,
      },
      isGuest: {
        type: "boolean",
        required: false,
        defaultValue: false,
        // Set only by the demo guest endpoint (direct DB insert).
        input: false,
      },
    },
  },
  session: {
    // Sessions live in Postgres. No cookie cache, so sign-out / revocation is
    // effective immediately on the next request.
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh expiry at most once a day
  },
  databaseHooks: {
    user: {
      create: {
        // Defense in depth: every user created through Better Auth is a student.
        // Admins exist only via the seed script (direct DB insert).
        before: async (user) => ({ data: { ...user, role: "student", isGuest: false } }),
      },
      update: {
        // Role changes never go through Better Auth endpoints.
        before: async (data) => {
          if (!("role" in data) && !("isGuest" in data)) return;
          const rest = { ...data };
          delete rest.role;
          delete rest.isGuest;
          return { data: rest };
        },
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      const rule = AUTH_LIMITS[ctx.path];
      if (!rule) return;
      const result = await rateLimit({
        key: authLimitKey(ctx.path, ctx.headers, ctx.body),
        limit: rule.limit,
        windowSeconds: rule.windowSeconds,
        failMode: "open",
      });
      if (!result.allowed) {
        throw new APIError(
          "TOO_MANY_REQUESTS",
          { message: "Muitas tentativas. Tente novamente em instantes.", code: "RATE_LIMITED" },
          { "Retry-After": String(result.retryAfterSeconds) },
        );
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      // A successful sign-in clears the failure window for that IP + e-mail.
      if (ctx.path === "/sign-in/email" && ctx.context.newSession) {
        await resetRateLimit(authLimitKey(ctx.path, ctx.headers, ctx.body));
      }
    }),
  },
  rateLimit: {
    // Built-in, in-memory, production only. Per-IP+email Redis limits are
    // layered on top by src/server/cache.
    enabled: isProd,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 10 },
      "/sign-up/email": { window: 60, max: 5 },
    },
  },
  advanced: {
    // Same trust rule for Better Auth's built-in limiter (see clientIp above).
    ipAddress: { ipAddressHeaders: ["x-real-ip"] },
    useSecureCookies: isProd,
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
    },
  },
  // nextCookies must be the last plugin: lets server actions set auth cookies.
  plugins: [nextCookies()],
});

export type Auth = typeof auth;
export type AuthSession = typeof auth.$Infer.Session;
export type AuthUser = AuthSession["user"];
