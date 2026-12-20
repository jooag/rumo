import { connection } from "next/server";
import { pingDb } from "@/server/db";
import { pingRedis } from "@/server/cache/redis";

/** GET /api/v1/health — liveness of Postgres and Redis. Public, never cached. */
export async function GET() {
  await connection(); // always evaluate per request, never prerender

  const timeout = <T,>(p: Promise<T>, fallback: T, ms = 3_000) =>
    Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);

  const [db, redis] = await Promise.all([
    timeout(pingDb().catch(() => false), false),
    timeout(pingRedis(), false),
  ]);
  const ok = db && redis;

  return Response.json(
    { status: ok ? "ok" : "degraded", db: db ? "up" : "down", redis: redis ? "up" : "down" },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
