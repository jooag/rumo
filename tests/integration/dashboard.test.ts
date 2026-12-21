/**
 * Dashboard metrics against the seeded compose Postgres + Redis.
 * Checks metric shapes/invariants, the Redis read-through cache, invalidation, and the API guard.
 * next/headers is mocked (guards read cookies through headers()); next/server's connection()
 * is stubbed because there is no request scope in Vitest.
 */
import { inArray, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const reqHeaders = { current: new Headers() };

vi.mock("next/headers", () => ({
  headers: async () => reqHeaders.current,
  cookies: async () => ({
    get: () => undefined,
    getAll: () => [],
    set: () => {},
    delete: () => {},
    has: () => false,
  }),
}));
vi.mock("next/navigation", () => ({
  unstable_rethrow: () => {},
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const { auth } = await import("@/server/auth/auth");
const { db } = await import("@/server/db");
const { courses, enrollments, lessonProgress, lessons, user } = await import("@/server/db/schema");
const { redis, closeRedis } = await import("@/server/cache/redis");
const { DASHBOARD_PREFIX, invalidateDashboard } = await import("@/server/cache/keys");
const dashboard = await import("@/server/services/dashboard");
const route = await import("@/app/api/v1/admin/dashboard/route");
const refreshRoute = await import("@/app/api/v1/admin/dashboard/refresh/route");

const METRICS = [
  "kpis",
  "enrollments_per_week",
  "completion_by_course",
  "enrollments_by_track",
  "abandonment_by_lesson",
];

const suffix = Date.now().toString(36);
const STUDENT = {
  email: `dash.student.${suffix}@exemplo.com`,
  password: "senha-teste-123",
  name: "Aluno Dash",
};
const ADMIN = {
  email: `dash.admin.${suffix}@exemplo.com`,
  password: "senha-teste-123",
  name: "Admin Dash",
};
const cookieFor: Record<string, string> = {};

async function signIn(email: string, password: string): Promise<string> {
  const res = await auth.api.signInEmail({
    body: { email, password },
    asResponse: true,
  });
  expect(res.status).toBe(200);
  return res.headers
    .getSetCookie()
    .find((c) => c.includes("session_token"))!
    .split(";")[0];
}

function as(who: "anon" | "student" | "admin") {
  reqHeaders.current = new Headers(who === "anon" ? {} : { cookie: cookieFor[who] });
}

async function dashboardKeys(): Promise<string[]> {
  const keys: string[] = [];
  let cursor = "0";
  do {
    const [next, batch] = await redis.scan(cursor, "MATCH", `${DASHBOARD_PREFIX}*`, "COUNT", 200);
    cursor = next;
    keys.push(...batch);
  } while (cursor !== "0");
  return keys.sort();
}

beforeAll(async () => {
  await auth.api.signUpEmail({ body: STUDENT });
  await auth.api.signUpEmail({ body: ADMIN });
  await db.update(user).set({ role: "admin" }).where(eq(user.email, ADMIN.email));
  cookieFor.student = await signIn(STUDENT.email, STUDENT.password);
  cookieFor.admin = await signIn(ADMIN.email, ADMIN.password);
});

afterAll(async () => {
  await db.delete(user).where(inArray(user.email, [STUDENT.email, ADMIN.email]));
  await invalidateDashboard();
  await closeRedis();
});

beforeEach(async () => {
  vi.restoreAllMocks();
  as("anon");
  await invalidateDashboard();
});

describe("dashboard metrics (seeded data)", () => {
  it("returns every metric with the expected shape and invariants", async () => {
    const d = await dashboard.getDashboard();

    expect(d.track).toBeNull();
    expect(Number.isNaN(Date.parse(d.updatedAt))).toBe(false);

    // KPIs: integers, windows consistent with totals, rate in [0, 1].
    const k = d.kpis;
    for (const v of Object.values(k)) expect(typeof v).toBe("number");
    expect(k.totalEnrollments).toBeGreaterThan(0);
    expect(k.enrollmentsLast30d).toBeLessThanOrEqual(k.totalEnrollments);
    expect(k.completedEnrollments).toBeLessThanOrEqual(k.totalEnrollments);
    expect(k.completionRate).toBeGreaterThanOrEqual(0);
    expect(k.completionRate).toBeLessThanOrEqual(1);
    expect(k.completionRate).toBeCloseTo(k.completedEnrollments / k.totalEnrollments, 10);

    // Weekly series: exactly 12 consecutive Mondays, zero-filled.
    expect(d.enrollmentsPerWeek).toHaveLength(12);
    const days = d.enrollmentsPerWeek.map((p) => Date.parse(`${p.weekStart}T12:00:00Z`));
    for (let i = 1; i < days.length; i++) expect(days[i] - days[i - 1]).toBe(7 * 86_400_000);
    for (const p of d.enrollmentsPerWeek) {
      expect(new Date(`${p.weekStart}T12:00:00Z`).getUTCDay()).toBe(1);
      expect(Number.isInteger(p.enrollments) && p.enrollments >= 0).toBe(true);
    }
    // Every enrollment is at most 90 days old in the seed, so all of them fit in 12 weeks or close to it.
    expect(d.enrollmentsPerWeek.reduce((s, p) => s + p.enrollments, 0)).toBeLessThanOrEqual(
      k.totalEnrollments,
    );

    // Completion per course: bounded rates matching the counts; totals add up to the KPI.
    expect(d.completionByCourse.length).toBeGreaterThan(0);
    for (const c of d.completionByCourse) {
      expect(c.completionRate).toBeGreaterThanOrEqual(0);
      expect(c.completionRate).toBeLessThanOrEqual(1);
      expect(c.completed).toBeLessThanOrEqual(c.enrollments);
      expect(["flow", "focus", "mastery"]).toContain(c.track);
    }
    expect(d.completionByCourse.reduce((s, c) => s + c.enrollments, 0)).toBe(k.totalEnrollments);

    // By track: the three tracks, shares sum to 1.
    expect(d.enrollmentsByTrack.map((t) => t.track)).toEqual(["flow", "focus", "mastery"]);
    expect(d.enrollmentsByTrack.reduce((s, t) => s + t.enrollments, 0)).toBe(k.totalEnrollments);
    expect(d.enrollmentsByTrack.reduce((s, t) => s + t.share, 0)).toBeCloseTo(1, 10);

    // Abandonment: ≤ 10 rows, sorted by count desc, rate = count / course enrollments.
    expect(d.abandonment.length).toBeGreaterThan(0);
    expect(d.abandonment.length).toBeLessThanOrEqual(10);
    for (let i = 1; i < d.abandonment.length; i++) {
      expect(d.abandonment[i - 1].abandoned).toBeGreaterThanOrEqual(d.abandonment[i].abandoned);
    }
    for (const r of d.abandonment) {
      expect(r.abandoned).toBeGreaterThan(0);
      expect(r.rate).toBeCloseTo(r.abandoned / r.courseEnrollments, 10);
      expect(r.rate).toBeLessThanOrEqual(1);
      expect(r.lessonNumber).toBeGreaterThanOrEqual(1);
    }
  });

  it("filters by track and keeps a separate cache entry per scope", async () => {
    const all = await dashboard.getDashboard();
    const flow = await dashboard.getDashboard("flow");

    expect(flow.track).toBe("flow");
    expect(flow.completionByCourse.every((c) => c.track === "flow")).toBe(true);
    expect(flow.abandonment.every((r) => r.track === "flow")).toBe(true);
    expect(flow.enrollmentsByTrack).toEqual([expect.objectContaining({ track: "flow", share: 1 })]);
    expect(flow.kpis.totalEnrollments).toBe(
      all.enrollmentsByTrack.find((t) => t.track === "flow")!.enrollments,
    );

    const keys = await dashboardKeys();
    expect(keys).toContain(`${DASHBOARD_PREFIX}kpis:all`);
    expect(keys).toContain(`${DASHBOARD_PREFIX}kpis:flow`);
  });

  it("parseDashboardTrack only accepts known slugs", () => {
    expect(dashboard.parseDashboardTrack("focus")).toBe("focus");
    expect(dashboard.parseDashboardTrack("x'; drop table users;--")).toBeNull();
    expect(dashboard.parseDashboardTrack(undefined)).toBeNull();
  });
});

describe("dashboard cache", () => {
  it("computes once, then serves every metric from Redis with a 5-minute TTL", async () => {
    const execute = vi.spyOn(db, "execute");

    const first = await dashboard.getDashboard();
    expect(execute).toHaveBeenCalledTimes(METRICS.length); // one SQL query per metric

    const keys = await dashboardKeys();
    // Metrics with course/lesson names are cached per content locale (pt without a cookie).
    const localizedMetrics = new Set(["completion_by_course", "abandonment_by_lesson"]);
    expect(keys).toEqual(
      METRICS.map((m) => dashboard.dashboardCacheKey(m, null, localizedMetrics.has(m) ? "pt" : undefined)).sort(),
    );
    for (const key of keys) {
      const ttl = await redis.ttl(key);
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(dashboard.DASHBOARD_TTL_SECONDS);
    }

    const second = await dashboard.getDashboard();
    expect(execute).toHaveBeenCalledTimes(METRICS.length); // cache hit: no new queries
    expect(second).toEqual(first);
  });

  it("invalidateDashboard clears every dashboard key (all scopes)", async () => {
    await dashboard.getDashboard();
    await dashboard.getDashboard("mastery");
    expect((await dashboardKeys()).length).toBe(METRICS.length * 2);

    await invalidateDashboard();
    expect(await dashboardKeys()).toEqual([]);
  });

  it("refreshDashboard recomputes with a newer timestamp", async () => {
    const before = await dashboard.getDashboard();
    await new Promise((r) => setTimeout(r, 10));
    const after = await dashboard.refreshDashboard();
    expect(Date.parse(after.updatedAt)).toBeGreaterThan(Date.parse(before.updatedAt));
  });
});

describe("GET /api/v1/admin/dashboard", () => {
  const req = (path = "/api/v1/admin/dashboard") => new Request(`http://localhost${path}`);

  it("401 anonymous, 403 student", async () => {
    as("anon");
    expect((await route.GET(req(), {})).status).toBe(401);
    as("student");
    const res = await route.GET(req(), {});
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: "FORBIDDEN" } });
  });

  it("200 for an admin, with every metric and no shared caching", async () => {
    as("admin");
    const res = await route.GET(req("/api/v1/admin/dashboard?track=focus"), {});
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const body = await res.json();
    expect(body).toMatchObject({
      track: "focus",
      kpis: expect.any(Object),
      updatedAt: expect.any(String),
    });
    expect(body.enrollmentsPerWeek).toHaveLength(12);
  });

  it("POST /refresh is admin-only", async () => {
    const post = new Request("http://localhost/api/v1/admin/dashboard/refresh", { method: "POST" });
    as("student");
    expect((await refreshRoute.POST(post, {})).status).toBe(403);
    as("admin");
    expect((await refreshRoute.POST(post, {})).status).toBe(200);
  });
});

describe("demo guests and locale", () => {
  const GUEST_ID = `dash-guest-${suffix}`;

  afterAll(async () => {
    await db.delete(user).where(eq(user.id, GUEST_ID));
  });

  it("leaves guest users out of every metric", async () => {
    const before = await dashboard.getDashboard();

    const [course] = await db.select({ id: courses.id }).from(courses).where(eq(courses.status, "published")).limit(1);
    const [lesson] = await db.select({ id: lessons.id }).from(lessons).where(eq(lessons.courseId, course.id)).limit(1);
    await db.insert(user).values({ id: GUEST_ID, name: "Visitante", email: `${GUEST_ID}@demo.local`, isGuest: true });
    await db.insert(enrollments).values({ userId: GUEST_ID, courseId: course.id, completedAt: new Date() });
    await db.insert(lessonProgress).values({
      userId: GUEST_ID,
      lessonId: lesson.id,
      courseId: course.id,
      status: "completed",
      completedAt: new Date(),
    });
    await invalidateDashboard();

    const after = await dashboard.getDashboard();
    expect(after.kpis).toEqual(before.kpis);
    expect(after.enrollmentsPerWeek).toEqual(before.enrollmentsPerWeek);
    expect(after.completionByCourse).toEqual(before.completionByCourse);
    expect(after.enrollmentsByTrack).toEqual(before.enrollmentsByTrack);
    expect(after.abandonment).toEqual(before.abandonment);
  });

  it("caches localized metrics per locale under the same prefix", async () => {
    const [course] = await db
      .select({ id: courses.id, title: courses.title })
      .from(courses)
      .where(eq(courses.status, "published"))
      .limit(1);
    const original = await db.select({ titleEn: courses.titleEn }).from(courses).where(eq(courses.id, course.id));
    await db.update(courses).set({ titleEn: `EN ${course.title}` }).where(eq(courses.id, course.id));
    try {
      const pt = await dashboard.getDashboard(null, "pt");
      const en = await dashboard.getDashboard(null, "en");
      expect(pt.completionByCourse.find((c) => c.courseId === course.id)?.title).toBe(course.title);
      expect(en.completionByCourse.find((c) => c.courseId === course.id)?.title).toBe(`EN ${course.title}`);

      const keys = await dashboardKeys();
      expect(keys).toContain(`${DASHBOARD_PREFIX}completion_by_course:all:pt`);
      expect(keys).toContain(`${DASHBOARD_PREFIX}completion_by_course:all:en`);
      await invalidateDashboard();
      expect(await dashboardKeys()).toEqual([]);
    } finally {
      await db.update(courses).set({ titleEn: original[0].titleEn }).where(eq(courses.id, course.id));
    }
  });
});
