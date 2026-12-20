import "server-only";
import { redis } from "./redis";

/**
 * Read-through cache helpers on Redis.
 *
 * Fail-open: Redis is an optimization here, never a dependency. If it is
 * down, getOrSet just calls the loader and invalidate logs and returns 0
 * (stale entries then expire by TTL).
 *
 * Values are JSON-serialized: Dates come back as ISO strings, Maps/Sets and
 * undefined are not preserved. Return plain JSON-friendly objects from loaders.
 */

/**
 * Builds a versioned key: versionedKey("dashboard", 1, "kpis") → "dashboard:v1:kpis".
 * Bump the version when the cached shape changes so old entries are ignored.
 */
export function versionedKey(
  namespace: string,
  version: number | string,
  ...parts: Array<string | number>
): string {
  return [namespace, `v${version}`, ...parts.map(String)].join(":");
}

function logCacheError(op: string, key: string, err: unknown) {
  console.warn(`[cache] ${op} failed for "${key}", continuing without cache:`, (err as Error)?.message ?? err);
}

export async function getOrSet<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  try {
    const hit = await redis.get(key);
    if (hit !== null) return JSON.parse(hit) as T;
  } catch (err) {
    logCacheError("get", key, err);
    // Redis unavailable or corrupt entry: fall through to the loader.
  }

  const value = await loader();

  if (value !== undefined) {
    try {
      await redis.set(key, JSON.stringify(value), "EX", Math.max(1, Math.floor(ttlSeconds)));
    } catch (err) {
      logCacheError("set", key, err);
    }
  }
  return value;
}

/** Escape Redis glob metacharacters so a prefix is matched literally. */
function escapeGlob(s: string): string {
  return s.replace(/[*?[\]\\]/g, "\\$&");
}

/**
 * Deletes exact keys and/or every key under a prefix.
 * An argument ending in "*" is a prefix ("dashboard:v1:*"); anything else is an exact key.
 * Prefixes are walked with SCAN (never KEYS) and removed with UNLINK in batches.
 * Returns how many keys were removed (0 if Redis is unavailable).
 */
export async function invalidate(...keysOrPrefixes: string[]): Promise<number> {
  let removed = 0;
  const exact = keysOrPrefixes.filter((k) => !k.endsWith("*"));
  const prefixes = keysOrPrefixes.filter((k) => k.endsWith("*")).map((k) => k.slice(0, -1));

  try {
    if (exact.length > 0) removed += await redis.unlink(...exact);

    for (const prefix of prefixes) {
      let cursor = "0";
      const match = `${escapeGlob(prefix)}*`;
      do {
        const [next, keys] = await redis.scan(cursor, "MATCH", match, "COUNT", 200);
        cursor = next;
        if (keys.length > 0) removed += await redis.unlink(...keys);
      } while (cursor !== "0");
    }
  } catch (err) {
    logCacheError("invalidate", keysOrPrefixes.join(","), err);
  }
  return removed;
}
