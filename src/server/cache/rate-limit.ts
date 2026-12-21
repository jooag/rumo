import "server-only";
import { randomUUID } from "node:crypto";
import type { Redis } from "ioredis";
import { redis } from "./redis";

/**
 * Redis-backed limits.
 *
 * Failure policy (what happens when Redis is unreachable) is chosen per call:
 *
 * | use                          | failMode | why                                                        |
 * |------------------------------|----------|------------------------------------------------------------|
 * | login (per IP+email, 5/min)  | open     | Redis outage must not lock everyone out; passwords are     |
 * |                              |          | still hashed + checked, and the error is logged.           |
 * | signup                       | open     | same reasoning as login.                                   |
 * | tutor per user (20/h)        | closed   | the tutor spends a shared, free Gemini quota; without      |
 * | tutor global RPM             | closed   | Redis we can't account for it, so the tutor is disabled    |
 * | tutor daily cap              | closed   | ("tutor indisponível") rather than burning the quota.      |
 */

export type FailMode = "open" | "closed";

export interface RateLimitOptions {
  /** Full key, e.g. `login:rl:${ip}:${email}` or `tutor:rl:${userId}`. */
  key: string;
  /** Max requests allowed inside the window. */
  limit: number;
  windowSeconds: number;
  /** Behaviour if Redis is unavailable. See table above. */
  failMode: FailMode;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  /** Seconds until the next request would be allowed (0 when allowed). */
  retryAfterSeconds: number;
  /** True when the decision came from failMode because Redis errored. */
  degraded?: boolean;
}

/**
 * Sliding-window log on a sorted set, atomic in one Lua script.
 * Uses Redis' own clock (TIME) so multiple app instances agree.
 * Rejected requests are NOT recorded, so a client hammering the endpoint
 * isn't punished beyond the window.
 *
 * KEYS[1] = key; ARGV = window_ms, limit, unique member
 * returns { allowed(0|1), remaining, retry_after_ms }
 */
const SLIDING_WINDOW_LUA = `
local key = KEYS[1]
local window = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local t = redis.call('TIME')
local now = tonumber(t[1]) * 1000 + math.floor(tonumber(t[2]) / 1000)
redis.call('ZREMRANGEBYSCORE', key, '-inf', now - window)
local count = redis.call('ZCARD', key)
if count < limit then
  redis.call('ZADD', key, now, ARGV[3])
  redis.call('PEXPIRE', key, window)
  return {1, limit - count - 1, 0}
end
local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
local retry = window
if oldest[2] then retry = tonumber(oldest[2]) + window - now end
if retry < 1 then retry = 1 end
return {0, 0, retry}
`;

type WithSlidingWindow = Redis & {
  rumoSlidingWindow(key: string, windowMs: number, limit: number, member: string): Promise<[number, number, number]>;
};

/** Exposed for tests (to simulate Redis failures). */
export function limiterClient(): WithSlidingWindow {
  const client = redis as WithSlidingWindow;
  // defineCommand caches the script (EVALSHA with EVAL fallback).
  if (typeof client.rumoSlidingWindow !== "function") {
    client.defineCommand("rumoSlidingWindow", { numberOfKeys: 1, lua: SLIDING_WINDOW_LUA });
  }
  return client;
}

export async function rateLimit({ key, limit, windowSeconds, failMode }: RateLimitOptions): Promise<RateLimitResult> {
  try {
    const [allowed, remaining, retryMs] = await limiterClient().rumoSlidingWindow(
      key,
      Math.round(windowSeconds * 1000),
      limit,
      randomUUID(),
    );
    return {
      allowed: allowed === 1,
      remaining: Number(remaining),
      retryAfterSeconds: allowed === 1 ? 0 : Math.max(1, Math.ceil(Number(retryMs) / 1000)),
    };
  } catch (err) {
    console.error(`[rate-limit] redis error on "${key}", failing ${failMode}:`, (err as Error)?.message ?? err);
    return failMode === "open"
      ? { allowed: true, remaining: limit, retryAfterSeconds: 0, degraded: true }
      : { allowed: false, remaining: 0, retryAfterSeconds: 60, degraded: true };
  }
}

/** Clears a limiter key (e.g. after a successful login). Best effort. */
export async function resetRateLimit(key: string): Promise<void> {
  try {
    await redis.unlink(key);
  } catch (err) {
    console.warn(`[rate-limit] reset failed for "${key}":`, (err as Error)?.message ?? err);
  }
}

/**
 * Gemini free-tier daily quotas reset at midnight Pacific time, so the daily
 * budget follows the same calendar day.
 */
export function quotaDay(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date); // en-CA → yyyy-mm-dd
}

export interface DailyCounterResult {
  allowed: boolean;
  count: number;
  remaining: number;
  degraded?: boolean;
}

/**
 * Increments `${prefix}:${yyyy-mm-dd}` (e.g. tutor:day:2026-12-20) and reports
 * whether the cap is still respected. The key expires after 48h.
 * Always fail-closed: it guards a shared paid/free quota.
 */
export async function incrementDailyCounter(prefix: string, cap: number, date = new Date()): Promise<DailyCounterResult> {
  const key = `${prefix}:${quotaDay(date)}`;
  try {
    const res = await redis.multi().incr(key).expire(key, 48 * 3600, "NX").exec();
    if (!res) throw new Error("transaction aborted");
    const [[incrErr, rawCount], [expErr]] = res;
    const count = Number(rawCount);
    if (incrErr) throw incrErr;
    if (expErr) throw expErr;
    return { allowed: count <= cap, count, remaining: Math.max(0, cap - count) };
  } catch (err) {
    console.error(`[rate-limit] daily counter "${key}" unavailable, failing closed:`, (err as Error)?.message ?? err);
    return { allowed: false, count: cap, remaining: 0, degraded: true };
  }
}

/** Current value of a daily counter without incrementing (for admin/UI). Null if Redis is down. */
export async function getDailyCount(prefix: string, date = new Date()): Promise<number | null> {
  try {
    return Number((await redis.get(`${prefix}:${quotaDay(date)}`)) ?? 0);
  } catch {
    return null;
  }
}
