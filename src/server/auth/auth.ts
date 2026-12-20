import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/server/db";
import * as schema from "@/server/db/schema";
import { env } from "@/server/env";

const isProd = env.NODE_ENV === "production";

export const auth = betterAuth({
  appName: "BWG Cursos",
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
        before: async (user) => ({ data: { ...user, role: "student" } }),
      },
      update: {
        // Role changes never go through Better Auth endpoints.
        before: async (data) => {
          if (!("role" in data)) return;
          const rest = { ...data };
          delete rest.role;
          return { data: rest };
        },
      },
    },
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
