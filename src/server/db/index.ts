import "server-only";
import { sql } from "drizzle-orm";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/server/env";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

/**
 * Keep one postgres.js pool across Next dev HMR reloads; otherwise every reload
 * would open a fresh pool and exhaust connections.
 */
const globalForDb = globalThis as unknown as {
  __pgClient?: ReturnType<typeof postgres>;
  __db?: Database;
};

const client =
  globalForDb.__pgClient ??
  postgres(env.DATABASE_URL, {
    max: env.NODE_ENV === "production" ? 10 : 5,
    idle_timeout: 20,
    connect_timeout: 10,
    onnotice: () => {},
  });

export const db: Database = globalForDb.__db ?? drizzle(client, { schema });

if (env.NODE_ENV !== "production") {
  globalForDb.__pgClient = client;
  globalForDb.__db = db;
}

export { schema };

/** Cheap liveness probe for health checks. Never throws. */
export async function pingDb(): Promise<boolean> {
  try {
    await db.execute(sql`select 1`);
    return true;
  } catch {
    return false;
  }
}
