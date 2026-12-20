import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { closeRedis, pingRedis, redis } from "@/server/cache/redis";
import { getOrSet, invalidate, versionedKey } from "@/server/cache/cache";

const P = `test:cache:${process.pid}:`;

afterEach(() => {
  vi.restoreAllMocks();
});
afterAll(async () => {
  await invalidate(`${P}*`);
  await closeRedis();
});

describe("cache helpers", () => {
  it("pings Redis", async () => {
    expect(await pingRedis()).toBe(true);
  });

  it("builds versioned keys", () => {
    expect(versionedKey("dashboard", 1, "kpis")).toBe("dashboard:v1:kpis");
    expect(versionedKey("tutor", 2, "c1", 42)).toBe("tutor:v2:c1:42");
  });

  it("getOrSet loads once, then serves from cache with TTL", async () => {
    const key = `${P}obj`;
    const loader = vi.fn(async () => ({ total: 3, rows: [{ a: 1 }], at: "2026-12-20T00:00:00.000Z" }));

    const first = await getOrSet(key, 60, loader);
    const second = await getOrSet(key, 60, loader);

    expect(second).toEqual(first);
    expect(loader).toHaveBeenCalledTimes(1);
    const ttl = await redis.ttl(key);
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(60);
  });

  it("caches falsy values like 0 and null", async () => {
    const loader = vi.fn(async () => 0);
    await getOrSet(`${P}zero`, 60, loader);
    expect(await getOrSet(`${P}zero`, 60, loader)).toBe(0);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("invalidates exact keys and prefixes (SCAN), leaving others", async () => {
    for (let i = 0; i < 450; i++) await redis.set(`${P}pre:${i}`, "1", "EX", 60);
    await redis.set(`${P}keep`, "1", "EX", 60);
    await redis.set(`${P}exact`, "1", "EX", 60);

    const removed = await invalidate(`${P}pre:*`, `${P}exact`);
    expect(removed).toBe(451);
    expect(await redis.exists(`${P}keep`)).toBe(1);
    expect(await redis.exists(`${P}pre:7`)).toBe(0);
  });

  it("treats glob characters in a prefix literally", async () => {
    await redis.set(`${P}g?x:1`, "1", "EX", 60);
    await redis.set(`${P}gax:1`, "1", "EX", 60);
    expect(await invalidate(`${P}g?x:*`)).toBe(1);
    expect(await redis.exists(`${P}gax:1`)).toBe(1);
  });

  it("fails open: Redis errors fall back to the loader", async () => {
    vi.spyOn(redis, "get").mockRejectedValue(new Error("ECONNREFUSED"));
    vi.spyOn(redis, "set").mockRejectedValue(new Error("ECONNREFUSED"));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const loader = vi.fn(async () => "fresh");

    expect(await getOrSet(`${P}down`, 60, loader)).toBe("fresh");
    expect(await getOrSet(`${P}down`, 60, loader)).toBe("fresh");
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("fails open: invalidate returns 0 instead of throwing", async () => {
    vi.spyOn(redis, "unlink").mockRejectedValue(new Error("ECONNREFUSED"));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await invalidate(`${P}whatever`)).toBe(0);
  });
});
