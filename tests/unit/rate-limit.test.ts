import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { closeRedis, redis } from "@/server/cache/redis";
import { invalidate } from "@/server/cache/cache";
import {
  getDailyCount,
  incrementDailyCounter,
  limiterClient,
  quotaDay,
  rateLimit,
  resetRateLimit,
} from "@/server/cache/rate-limit";

const P = `test:rl:${process.pid}:`;

beforeAll(async () => {
  await invalidate(`${P}*`);
});
afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => {
  await invalidate(`${P}*`);
  await closeRedis();
});

describe("rateLimit (sliding window)", () => {
  it("allows up to the limit, then blocks with retry-after", async () => {
    const key = `${P}basic`;
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await rateLimit({ key, limit: 3, windowSeconds: 60, failMode: "closed" }));

    expect(results.map((r) => r.allowed)).toEqual([true, true, true, false]);
    expect(results.map((r) => r.remaining)).toEqual([2, 1, 0, 0]);
    expect(results[3].retryAfterSeconds).toBeGreaterThan(0);
    expect(results[3].retryAfterSeconds).toBeLessThanOrEqual(60);
    // Rejected attempts are not recorded.
    expect(await redis.zcard(key)).toBe(3);
    expect(await redis.pttl(key)).toBeGreaterThan(0);
  });

  it("slides: old entries leave the window", async () => {
    const key = `${P}slide`;
    expect((await rateLimit({ key, limit: 1, windowSeconds: 1, failMode: "closed" })).allowed).toBe(true);
    expect((await rateLimit({ key, limit: 1, windowSeconds: 1, failMode: "closed" })).allowed).toBe(false);
    await new Promise((r) => setTimeout(r, 1_100));
    expect((await rateLimit({ key, limit: 1, windowSeconds: 1, failMode: "closed" })).allowed).toBe(true);
  });

  it("is atomic under concurrency", async () => {
    const key = `${P}concurrent`;
    const results = await Promise.all(
      Array.from({ length: 25 }, () => rateLimit({ key, limit: 10, windowSeconds: 60, failMode: "closed" })),
    );
    expect(results.filter((r) => r.allowed)).toHaveLength(10);
  });

  it("keys are independent and reset clears a key", async () => {
    const a = `${P}a`;
    const b = `${P}b`;
    await rateLimit({ key: a, limit: 1, windowSeconds: 60, failMode: "closed" });
    expect((await rateLimit({ key: a, limit: 1, windowSeconds: 60, failMode: "closed" })).allowed).toBe(false);
    expect((await rateLimit({ key: b, limit: 1, windowSeconds: 60, failMode: "closed" })).allowed).toBe(true);
    await resetRateLimit(a);
    expect((await rateLimit({ key: a, limit: 1, windowSeconds: 60, failMode: "closed" })).allowed).toBe(true);
  });

  it("fails open or closed when Redis errors", async () => {
    const client = limiterClient();
    vi.spyOn(client, "rumoSlidingWindow").mockRejectedValue(new Error("ECONNREFUSED"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const open = await rateLimit({ key: `${P}x`, limit: 5, windowSeconds: 60, failMode: "open" });
    expect(open).toMatchObject({ allowed: true, degraded: true });

    const closed = await rateLimit({ key: `${P}x`, limit: 5, windowSeconds: 60, failMode: "closed" });
    expect(closed).toMatchObject({ allowed: false, degraded: true });
    expect(closed.retryAfterSeconds).toBeGreaterThan(0);
  });
});

describe("incrementDailyCounter", () => {
  it("counts per quota day and enforces the cap", async () => {
    const prefix = `${P}day`;
    const day = new Date("2026-12-20T12:00:00Z");
    const r = [];
    for (let i = 0; i < 3; i++) r.push(await incrementDailyCounter(prefix, 2, day));
    expect(r.map((x) => x.allowed)).toEqual([true, true, false]);
    expect(r.map((x) => x.count)).toEqual([1, 2, 3]);
    expect(await getDailyCount(prefix, day)).toBe(3);

    const ttl = await redis.ttl(`${prefix}:${quotaDay(day)}`);
    expect(ttl).toBeGreaterThan(47 * 3600);

    // A different quota day starts from zero.
    expect((await incrementDailyCounter(prefix, 2, new Date("2026-12-22T12:00:00Z"))).count).toBe(1);
  });

  it("uses the Pacific-time calendar day (Gemini quota reset)", () => {
    // 05:00 UTC on Dec 21 is still Dec 20 in Los Angeles.
    expect(quotaDay(new Date("2026-12-21T05:00:00Z"))).toBe("2026-12-20");
    expect(quotaDay(new Date("2026-12-21T09:00:00Z"))).toBe("2026-12-21");
  });

  it("fails closed when Redis errors", async () => {
    vi.spyOn(redis, "multi").mockImplementation(() => {
      throw new Error("ECONNREFUSED");
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await incrementDailyCounter(`${P}day2`, 100)).toMatchObject({ allowed: false, degraded: true });
  });
});
