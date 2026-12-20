import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { Auth } from "@/server/auth/auth";

/**
 * Browser auth client (same origin, so no baseURL needed).
 * `session.user.role` is typed as "admin" | "student" (read-only; the server
 * ignores it on sign-up/update).
 */
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<Auth>()],
});

export const { signIn, signUp, signOut, useSession, getSession } = authClient;
export type ClientSession = typeof authClient.$Infer.Session;
