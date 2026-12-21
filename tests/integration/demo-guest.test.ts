/**
 * One-click guest demo against the real Postgres/Redis (compose, seeded).
 * The route handler is called directly; next/headers is mocked.
 */
import { and, eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";

const reqHeaders = { current: new Headers() };
vi.mock("next/headers", () => ({
  headers: async () => reqHeaders.current,
  cookies: async () => ({
    get: (name: string) => {
      const m = (reqHeaders.current.get("cookie") ?? "").match(new RegExp(`(?:^|; )${name}=([^;]+)`));
      return m ? { name, value: m[1] } : undefined;
    },
    getAll: () => [],
    set: () => {},
    delete: () => {},
    has: () => false,
  }),
}));

const { POST } = await import("@/app/api/v1/demo/guest/route");
const { cleanupExpiredGuests, GUEST_TTL_HOURS } = await import("@/server/services/demo-guest");
const { auth } = await import("@/server/auth/auth");
const { db } = await import("@/server/db");
const schema = await import("@/server/db/schema");
const { redis } = await import("@/server/cache/redis");

// Unique fake IP per run so the per-IP limit never leaks across runs.
const IP = `10.250.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const created: string[] = [];

async function requestGuest(role: string, opts: { ip?: string; lang?: string } = {}) {
  const headers = new Headers({ "content-type": "application/json", "x-real-ip": opts.ip ?? IP });
  if (opts.lang) headers.set("cookie", `rumo-locale=${opts.lang}`);
  reqHeaders.current = headers;
  return POST(new Request("http://localhost/api/v1/demo/guest", { method: "POST", headers, body: JSON.stringify({ role }) }));
}

async function sessionFrom(res: Response) {
  const cookie = res.headers.getSetCookie().find((c) => c.includes("session_token"));
  expect(cookie).toBeTruthy();
  const session = await auth.api.getSession({ headers: new Headers({ cookie: cookie!.split(";")[0] }) });
  expect(session).toBeTruthy();
  created.push(session!.user.id);
  return session!;
}

afterAll(async () => {
  for (const id of created) {
    await db.delete(schema.courses).where(eq(schema.courses.createdBy, id));
    await db.delete(schema.user).where(eq(schema.user.id, id));
  }
  await redis.del(`demo:guest:${IP}`);
});

describe("POST /api/v1/demo/guest", () => {
  it("creates a signed-in student guest with a template journey", async () => {
    const res = await requestGuest("student", { lang: "en" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ redirect: "/inicio" });
    const session = await sessionFrom(res);
    const u = session.user as typeof session.user & { isGuest?: boolean; role?: string };
    expect(u.role).toBe("student");
    expect(u.isGuest).toBe(true);
    expect(u.name).toBe("Guest Student");

    const enrollments = await db.select().from(schema.enrollments).where(eq(schema.enrollments.userId, u.id));
    expect(enrollments.length).toBe(3);
    expect(enrollments.filter((e) => e.completedAt).length).toBe(1);
    const [cert] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.certificates)
      .innerJoin(schema.enrollments, eq(schema.enrollments.id, schema.certificates.enrollmentId))
      .where(eq(schema.enrollments.userId, u.id));
    expect(cert.n).toBe(1);
    const [started] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.lessonProgress)
      .where(and(eq(schema.lessonProgress.userId, u.id), eq(schema.lessonProgress.status, "started")));
    expect(started.n).toBe(1);
  });

  it("creates an admin guest (role from the server, not a credential the client knows)", async () => {
    const res = await requestGuest("admin");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ redirect: "/admin" });
    const session = await sessionFrom(res);
    expect((session.user as { role?: string }).role).toBe("admin");
  });

  it("rejects an unknown role", async () => {
    const res = await requestGuest("superadmin");
    expect(res.status).toBe(400);
  });

  it("limits guest creation per IP", async () => {
    const ip = `10.251.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
    let last: Response | undefined;
    for (let i = 0; i < 7; i++) {
      last = await requestGuest("admin", { ip });
      if (last.status === 200) await sessionFrom(last);
    }
    expect(last!.status).toBe(429);
    expect((await last!.json()).error.code).toBe("RATE_LIMITED");
    await redis.del(`demo:guest:${ip}`);
  });
});

describe("cleanupExpiredGuests", () => {
  it("deletes guests older than the TTL with their courses, and nobody else", async () => {
    const res = await requestGuest("admin");
    const session = await sessionFrom(res);
    const id = session.user.id;
    const [track] = await db.select({ id: schema.tracks.id }).from(schema.tracks).limit(1);
    await db.insert(schema.courses).values({
      trackId: track.id,
      positionInTrack: 99,
      slug: `guest-course-${id.slice(0, 8)}`,
      title: "Rascunho do visitante",
      summary: "x",
      descriptionMd: "x",
      level: "beginner",
      createdBy: id,
    });
    const old = new Date(Date.now() - (GUEST_TTL_HOURS + 1) * 3_600_000);
    await db.update(schema.user).set({ createdAt: old }).where(eq(schema.user.id, id));
    const realBefore = await db.select({ n: sql<number>`count(*)::int` }).from(schema.user).where(eq(schema.user.isGuest, false));

    expect(await cleanupExpiredGuests()).toBeGreaterThanOrEqual(1);

    expect(await db.select().from(schema.user).where(eq(schema.user.id, id))).toEqual([]);
    expect(await db.select().from(schema.courses).where(eq(schema.courses.createdBy, id))).toEqual([]);
    const realAfter = await db.select({ n: sql<number>`count(*)::int` }).from(schema.user).where(eq(schema.user.isGuest, false));
    expect(realAfter[0].n).toBe(realBefore[0].n);
  });
});
