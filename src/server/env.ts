import "server-only";
import { z } from "zod";

/**
 * Server environment, validated once at import time.
 * Never import this from client components.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 chars"),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().min(1).optional(),
  TUTOR_MODEL: z.string().default("gemini-flash-latest"),
  TUTOR_ROUTER_MODEL: z.string().default("gemini-flash-lite-latest"),
  TUTOR_GLOBAL_RPM: z.coerce.number().int().positive().default(8),
  TUTOR_DAILY_CAP: z.coerce.number().int().positive().default(200),
  TUTOR_MAX_CONTEXT_TOKENS: z.coerce.number().int().positive().default(60000),
});

// Treat empty strings (e.g. `KEY=` in .env) as unset so optional/default values apply.
const raw = Object.fromEntries(
  Object.entries(process.env).filter(([, v]) => v !== undefined && v !== ""),
);

const parsed = schema.safeParse(raw);
if (!parsed.success) {
  console.error("Invalid environment variables:", z.flattenError(parsed.error).fieldErrors);
  throw new Error("Invalid environment variables");
}

export const env = parsed.data;
export type Env = typeof env;
