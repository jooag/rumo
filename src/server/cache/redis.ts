import "server-only";
import { Redis } from "ioredis";
import { env } from "@/server/env";

/**
 * Shared ioredis client.
 *
 * - Singleton stored on globalThis so Next dev HMR doesn't leak a new
 *   connection on every reload.
 * - lazyConnect: nothing connects at import time (so `next build` and modules
 *   that never touch Redis don't open sockets). The first command connects.
 * - Fail fast: short connect/command timeouts and a single retry per request,
 *   so callers that "fail open" (cache, login limiter) degrade in ~1–2s
 *   instead of hanging the request while Redis is down.
 * - Reconnects in the background with capped backoff.
 */

const globalForRedis = globalThis as unknown as { __rumoRedis?: Redis };

let lastErrorLog = 0;

function createClient(): Redis {
  const client = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    connectTimeout: 2_000,
    commandTimeout: 1_500,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: true,
    retryStrategy: (times) => Math.min(times * 200, 2_000),
  });

  // Without an 'error' listener ioredis logs every reconnect failure as an
  // unhandled error. Log at most once every 10s.
  client.on("error", (err: Error) => {
    const now = Date.now();
    if (now - lastErrorLog > 10_000) {
      lastErrorLog = now;
      console.error("[redis] connection error:", err.message);
    }
  });

  return client;
}

export const redis: Redis = globalForRedis.__rumoRedis ?? createClient();

if (env.NODE_ENV !== "production") {
  globalForRedis.__rumoRedis = redis;
}

/** True when Redis answers PING. Never throws. */
export async function pingRedis(): Promise<boolean> {
  try {
    return (await redis.ping()) === "PONG";
  } catch {
    return false;
  }
}

/** Close the connection (tests and scripts). */
export async function closeRedis(): Promise<void> {
  if (redis.status === "end" || redis.status === "wait") {
    redis.disconnect();
    return;
  }
  try {
    await redis.quit();
  } catch {
    redis.disconnect();
  }
}
