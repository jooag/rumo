/**
 * Student learning flow (SPEC M2) against the real Postgres (compose):
 * tracks/catalog endpoints, enroll, open lesson (started upsert), complete
 * lesson → course completion + certificate, my progress and my certificates.
 * Route handlers are called directly with a mocked `next/headers` carrying
 * the session cookie. Creates its own student, admin and course (with a
 * two-lesson syllabus) and removes them afterwards.
 */
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const reqHeaders = { current: new Headers() };

vi.mock("next/headers", () => ({
  headers: async () => reqHeaders.current,
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => {}, delete: () => {}, has: () => false }),
}));
vi.mock("next/navigation", () => ({
  unstable_rethrow: () => {},
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

const { auth } = await import("@/server/auth/auth");
const { db } = await import("@/server/db");
const { courses, enrollments, lessonProgress, lessons, modules, tracks, user } = await import(
  "@/server/db/schema"
);
const tracksRoute = await import("@/app/api/v1/tracks/route");
const trackRoute = await import("@/app/api/v1/tracks/[slug]/route");
const coursesRoute = await import("@/app/api/v1/courses/route");
const courseRoute = await import("@/app/api/v1/courses/[slug]/route");
const enrollRoute = await import("@/app/api/v1/courses/[slug]/enroll/route");
const lessonRoute = await import("@/app/api/v1/lessons/[id]/route");
const completeRoute = await import("@/app/api/v1/lessons/[id]/complete/route");
const progressRoute = await import("@/app/api/v1/me/progress/route");
const certificatesRoute = await import("@/app/api/v1/me/certificates/route");

const suffix = Date.now().toString(36);
const STUDENT = { email: `learn.student.${suffix}@exemplo.com`, password: "senha-teste-123", name: "Aluno Fluxo" };
const ADMIN = { email: `learn.admin.${suffix}@exemplo.com`, password: "senha-teste-123", name: "Admin Fluxo" };
const cookieFor: Record<string, string> = {};

const SLUG = `curso-de-teste-fluxo-${suffix}`;
let courseId = "";
let lessonIds: string[] = [];

async function signIn(email: string, password: string): Promise<string> {
  const res = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
  expect(res.status).toBe(200);
  return res.headers.getSetCookie().find((c) => c.includes("session_token"))!.split(";")[0];
}

function as(who: "anon" | "student" | "admin") {
  reqHeaders.current = new Headers(who === "anon" ? {} : { cookie: cookieFor[who] });
}

/** Calls a dynamic route handler, resolving its (single) dynamic param. */
async function callRoute<Ctx extends { params: Promise<Record<string, string>> }>(
  handler: (req: Request, ctx: Ctx) => Promise<Response>,
  value: string,
  init: RequestInit = {},
): Promise<Response> {
  return handler(
    new Request(`http://localhost/api/v1/x/${value}`, init),
    // The ctx only ever carries the one dynamic segment the route reads.
    { params: Promise.resolve({ slug: value, id: value }) } as unknown as Ctx,
  );
}

beforeAll(async () => {
  await auth.api.signUpEmail({ body: STUDENT });
  await auth.api.signUpEmail({ body: ADMIN });
  await db.update(user).set({ role: "admin" }).where(eq(user.email, ADMIN.email));
  cookieFor.student = await signIn(STUDENT.email, STUDENT.password);
  cookieFor.admin = await signIn(ADMIN.email, ADMIN.password);

  // A published Flow course with one module and two lessons.
  const [track] = await db.select().from(tracks).where(eq(tracks.slug, "flow"));
  const [course] = await db
    .insert(courses)
    .values({
      trackId: track.id,
      positionInTrack: 99,
      slug: SLUG,
      title: "Curso de Teste do Fluxo",
      summary: "Curso criado pelo teste de integração do aluno.",
      descriptionMd: "## Sobre\nConteúdo de teste.",
      level: "beginner",
      status: "published",
      starterQuestions: ["O que é pontuação?"],
    })
    .returning({ id: courses.id });
  courseId = course.id;
  const [mod] = await db
    .insert(modules)
    .values({ courseId, title: "Módulo único", position: 1 })
    .returning({ id: modules.id });
  lessonIds = (
    await db
      .insert(lessons)
      .values([
        { moduleId: mod.id, courseId, position: 1, title: "Aula um", type: "text", contentMd: "# Aula um", durationMin: 5 },
        { moduleId: mod.id, courseId, position: 2, title: "Aula dois", type: "text", contentMd: "# Aula dois", durationMin: 5 },
      ])
      .returning({ id: lessons.id })
  ).map((l) => l.id);
});

afterAll(async () => {
  await db.delete(courses).where(inArray(courses.id, [courseId]));
  await db.delete(user).where(inArray(user.email, [STUDENT.email, ADMIN.email]));
});

beforeEach(() => as("anon"));

describe("catalog and tracks", () => {
  it("401 anonymous on every student endpoint", async () => {
    const endpoints: Array<() => Promise<Response>> = [
      () => tracksRoute.GET(new Request("http://localhost/api/v1/tracks"), {}),
      () => callRoute(trackRoute.GET, "flow"),
      () => coursesRoute.GET(new Request("http://localhost/api/v1/courses"), {}),
      () => callRoute(courseRoute.GET, SLUG),
      () => progressRoute.GET(new Request("http://localhost/api/v1/me/progress"), {}),
      () => certificatesRoute.GET(new Request("http://localhost/api/v1/me/certificates"), {}),
    ];
    for (const fn of endpoints) expect((await fn()).status).toBe(401);
  });

  it("lists tracks and courses with my (empty) progress", async () => {
    as("student");
    const tr = await tracksRoute.GET(new Request("http://localhost/api/v1/tracks"), {});
    expect(tr.status).toBe(200);
    const { tracks } = await tr.json();
    expect(tracks.map((t: { slug: string }) => t.slug)).toEqual(["flow", "focus", "mastery"]);
    expect(tracks[0].courses.every((c: { progress: { enrolled: boolean } }) => c.progress.enrolled === false)).toBe(true);

    // The seeded catalog is visible; the test course is too (published).
    const cr = await coursesRoute.GET(new Request("http://localhost/api/v1/courses"), {});
    const { courses } = await cr.json();
    expect(courses.some((c: { slug: string }) => c.slug === SLUG)).toBe(true);

    // Drafts must never appear: publish-status filter is enforced in SQL.
    const drafts = courses.filter((c: { status?: string }) => c.status === "draft");
    expect(drafts).toEqual([]);
  });

  it("filters by q, track and level; invalid values fall back gracefully", async () => {
    as("student");
    const url = (q: string) => new Request(`http://localhost/api/v1/courses${q}`);
    const byTitle = await coursesRoute.GET(url(`?q=${encodeURIComponent("Teste do Fluxo")}`), {});
    const slugs = ((await byTitle.json()).courses as { slug: string }[]).map((c) => c.slug);
    expect(slugs).toContain(SLUG);

    const byTrack = await coursesRoute.GET(url("?track=mastery"), {});
    expect(((await byTrack.json()).courses as { track: { slug: string } }[]).every((c) => c.track.slug === "mastery")).toBe(true);

    // An invalid level/track is dropped by the schema instead of 500ing.
    const bad = await coursesRoute.GET(url("?track=nope&level=wizard"), {});
    expect(bad.status).toBe(200);
    expect(((await bad.json()).courses as unknown[]).length).toBeGreaterThan(0);

    const unknown = await callRoute(courseRoute.GET, "curso-que-nao-existe");
    expect(unknown.status).toBe(404);
  });
});

describe("lesson access requires enrollment", () => {
  it("403 for a not-enrolled student, 404 for unknown lessons", async () => {
    as("student");
    let res = await callRoute(lessonRoute.GET, lessonIds[0]);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: "NOT_ENROLLED" } });

    res = await callRoute(completeRoute.POST, lessonIds[0], { method: "POST" });
    expect(res.status).toBe(403);

    res = await callRoute(lessonRoute.GET, "00000000-0000-4000-8000-000000000000");
    expect(res.status).toBe(404);
  });

  it("admins can read a lesson without enrolling (but not complete it)", async () => {
    as("admin");
    const res = await callRoute(lessonRoute.GET, lessonIds[0]);
    expect(res.status).toBe(200);
    expect(((await res.json()) as { enrolled: boolean }).enrolled).toBe(false);
    // No lesson_progress row was created for the admin.
    const [adminUser] = await db.select({ id: user.id }).from(user).where(eq(user.email, ADMIN.email));
    const rows = await db.select().from(lessonProgress).where(eq(lessonProgress.userId, adminUser.id));
    expect(rows).toEqual([]);
  });
});

describe("enroll → open → complete → certificate", () => {
  it("enrolls (201), is idempotent (200) and rejects unknown courses", async () => {
    as("student");
    const first = await callRoute(enrollRoute.POST, courseId, { method: "POST" });
    expect(first.status).toBe(201);
    const body1 = (await first.json()) as { enrollment: { created: boolean; firstLessonId: string } };
    expect(body1.enrollment.created).toBe(true);
    expect(body1.enrollment.firstLessonId).toBe(lessonIds[0]);

    const again = await callRoute(enrollRoute.POST, courseId, { method: "POST" });
    expect(again.status).toBe(200);
    expect(((await again.json()) as { enrollment: { created: boolean } }).enrollment.created).toBe(false);

    const unknown = await callRoute(enrollRoute.POST, "00000000-0000-4000-8000-000000000000", { method: "POST" });
    expect(unknown.status).toBe(404);
  });

  it("opening a lesson upserts lesson_progress(started)", async () => {
    as("student");
    const res = await callRoute(lessonRoute.GET, lessonIds[1]);
    expect(res.status).toBe(200);
    const view = (await res.json()) as {
      lesson: { id: string; number: number };
      course: { percent: number };
      prev: { id: string } | null;
    };
    expect(view.lesson.id).toBe(lessonIds[1]);
    expect(view.lesson.number).toBe(2);
    expect(view.prev?.id).toBe(lessonIds[0]);

    const [student] = await db.select({ id: user.id }).from(user).where(eq(user.email, STUDENT.email));
    const rows = await db
      .select({ lessonId: lessonProgress.lessonId, status: lessonProgress.status })
      .from(lessonProgress)
      .where(eq(lessonProgress.userId, student.id));
    expect(rows).toEqual([{ lessonId: lessonIds[1], status: "started" }]);
  });

  it("completing all lessons completes the course and issues a certificate", async () => {
    as("student");

    // First lesson: 1/2, not done yet.
    let res = await callRoute(completeRoute.POST, lessonIds[0], { method: "POST" });
    expect(res.status).toBe(200);
    let body = (await res.json()) as {
      lessonsCompleted: number;
      lessonCount: number;
      percent: number;
      courseCompleted: boolean;
      certificateCode: string | null;
    };
    expect(body).toMatchObject({ lessonsCompleted: 1, lessonCount: 2, percent: 50, courseCompleted: false });
    expect(body.certificateCode).toBeNull();

    // Completing again is idempotent (still 1/2).
    res = await callRoute(completeRoute.POST, lessonIds[0], { method: "POST" });
    body = await res.json();
    expect(body.lessonsCompleted).toBe(1);

    // Last lesson: course completed, certificate issued.
    res = await callRoute(completeRoute.POST, lessonIds[1], { method: "POST" });
    expect(res.status).toBe(200);
    body = await res.json();
    expect(body).toMatchObject({ lessonsCompleted: 2, lessonCount: 2, percent: 100, courseCompleted: true });
    expect(body.certificateCode).toMatch(/^RUMO-/);
    const code = body.certificateCode!;

    // enrollments.completed_at was set exactly once.
    const [enrollment] = await db
      .select({ completedAt: enrollments.completedAt })
      .from(enrollments)
      .where(eq(enrollments.courseId, courseId));
    expect(enrollment.completedAt).toBeTruthy();

    // Re-completing does not issue a second certificate.
    res = await callRoute(completeRoute.POST, lessonIds[1], { method: "POST" });
    body = await res.json();
    expect(body.courseCompleted).toBe(false);
    expect(body.certificateCode).toBeNull();

    // The certificate is in /me/certificates with the course and track.
    const certs = await certificatesRoute.GET(new Request("http://localhost:3000/api/v1/me/certificates"), {});
    const list = ((await certs.json()) as { certificates: { code: string; courseSlug: string; trackSlug: string }[] })
      .certificates;
    const mine = list.find((c) => c.code === code);
    expect(mine).toMatchObject({ courseSlug: SLUG, trackSlug: "flow" });

    // And it is retrievable by code (verification view).
    const { getCertificateByCode } = await import("@/server/services/progress");
    const view = await getCertificateByCode(code.toLowerCase());
    expect(view).toMatchObject({ code, courseSlug: SLUG, studentName: STUDENT.name, lessonCount: 2 });
    expect(await getCertificateByCode("RUMO-XXXX-XXXX")).toBeNull();
  });

  it("course detail now reports completion and progress, and me/progress reflects it", async () => {
    as("student");
    const res = await callRoute(courseRoute.GET, SLUG);
    const { course } = (await res.json()) as {
      course: { progress: { enrolled: boolean; percent: number; completedAt: string }; resumeLessonId: string };
    };
    expect(course.progress).toMatchObject({ enrolled: true, percent: 100 });
    expect(course.progress.completedAt).toBeTruthy();

    const pr = await progressRoute.GET(new Request("http://localhost/api/v1/me/progress"), {});
    const progress = (await pr.json()) as {
      stats: { coursesCompleted: number; lessonsCompleted: number };
      continue: { courseSlug: string } | null;
      tracks: { slug: string; percent: number; coursesCompleted: number }[];
    };
    expect(progress.stats.coursesCompleted).toBeGreaterThanOrEqual(1);
    expect(progress.stats.lessonsCompleted).toBeGreaterThanOrEqual(2);
    // The only enrolled course is completed, so there is nothing to "continue":
    // the home page shows its "all caught up" state instead.
    expect(progress.continue).toBeNull();
    const flow = progress.tracks.find((t) => t.slug === "flow")!;
    expect(flow.coursesCompleted).toBeGreaterThanOrEqual(1);
  });
});

describe("draft courses are invisible to students", () => {
  it("a draft course is 404 for a student but visible to an admin", async () => {
    await db.update(courses).set({ status: "draft" }).where(eq(courses.id, courseId));
    as("student");
    expect((await callRoute(courseRoute.GET, SLUG)).status).toBe(404);

    as("admin");
    const res = await callRoute(courseRoute.GET, SLUG);
    expect(res.status).toBe(200);
    expect(((await res.json()) as { course: { status: string } }).course.status).toBe("draft");
    await db.update(courses).set({ status: "published" }).where(eq(courses.id, courseId));
  });
});
