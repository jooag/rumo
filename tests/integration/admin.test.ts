/**
 * Admin course/curriculum API against the real Postgres (compose). Calls the route handlers
 * directly with a mocked `next/headers` carrying the session cookie. Creates its own users and
 * course, and removes them afterwards.
 */
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const reqHeaders = { current: new Headers() };
/** Content locale seen by the services (the rumo-locale cookie). */
const reqLocale = { current: undefined as "pt" | "en" | undefined };

vi.mock("next/headers", () => ({
  headers: async () => reqHeaders.current,
  cookies: async () => ({
    get: (name: string) => (name === "rumo-locale" && reqLocale.current ? { value: reqLocale.current } : undefined),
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
// The AI summary generator is another feature; keep it out of these tests.
const regenerate = vi.fn(async (id: string) => void id);
vi.mock("@/server/ai/summaries", () => ({ regenerateLessonSummary: (id: string) => regenerate(id) }));

const { auth } = await import("@/server/auth/auth");
const { db } = await import("@/server/db");
const { courses, lessons, modules, user } = await import("@/server/db/schema");
const coursesRoute = await import("@/app/api/v1/admin/courses/route");
const courseRoute = await import("@/app/api/v1/admin/courses/[id]/route");
const reorderRoute = await import("@/app/api/v1/admin/courses/[id]/reorder/route");
const modulesRoute = await import("@/app/api/v1/admin/modules/route");
const moduleRoute = await import("@/app/api/v1/admin/modules/[id]/route");
const lessonsRoute = await import("@/app/api/v1/admin/lessons/route");
const lessonRoute = await import("@/app/api/v1/admin/lessons/[id]/route");
const summaryRoute = await import("@/app/api/v1/admin/lessons/[id]/summary/route");
const studentsRoute = await import("@/app/api/v1/admin/students/route");

const suffix = Date.now().toString(36);
const STUDENT = { email: `adm.student.${suffix}@exemplo.com`, password: "senha-teste-123", name: "Aluno Admin Teste" };
const ADMIN = { email: `adm.admin.${suffix}@exemplo.com`, password: "senha-teste-123", name: "Admin Teste" };
const cookieFor: Record<string, string> = {};
const createdCourseIds: string[] = [];
const ZERO = "00000000-0000-4000-8000-000000000000";

async function signIn(email: string, password: string): Promise<string> {
  const res = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
  expect(res.status).toBe(200);
  return res.headers.getSetCookie().find((c) => c.includes("session_token"))!.split(";")[0];
}

function as(who: "anon" | "student" | "admin" | "guest" | "guest2") {
  reqHeaders.current = new Headers(who === "anon" ? {} : { cookie: cookieFor[who] });
}

type Handler = (req: Request, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;

function call(handler: unknown, method: string, opts: { id?: string; body?: unknown; query?: string } = {}) {
  const url = `http://localhost/api/v1/admin/x${opts.query ? `?${opts.query}` : ""}`;
  const req = new Request(url, {
    method,
    headers: { "content-type": "application/json" },
    body: opts.body === undefined ? undefined : typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body),
  });
  return (handler as Handler)(req, { params: Promise.resolve({ id: opts.id ?? ZERO }) });
}

beforeAll(async () => {
  await auth.api.signUpEmail({ body: STUDENT });
  await auth.api.signUpEmail({ body: ADMIN });
  await db.update(user).set({ role: "admin" }).where(eq(user.email, ADMIN.email));
  cookieFor.student = await signIn(STUDENT.email, STUDENT.password);
  cookieFor.admin = await signIn(ADMIN.email, ADMIN.password);
});

afterAll(async () => {
  if (createdCourseIds.length) await db.delete(courses).where(inArray(courses.id, createdCourseIds));
  await db.delete(user).where(inArray(user.email, [STUDENT.email, ADMIN.email]));
});

beforeEach(() => {
  as("anon");
  reqLocale.current = undefined;
});

describe("authorization", () => {
  const endpoints: Array<[string, unknown, string]> = [
    ["GET /admin/courses", coursesRoute.GET, "GET"],
    ["POST /admin/courses", coursesRoute.POST, "POST"],
    ["GET /admin/courses/:id", courseRoute.GET, "GET"],
    ["PATCH /admin/courses/:id", courseRoute.PATCH, "PATCH"],
    ["DELETE /admin/courses/:id", courseRoute.DELETE, "DELETE"],
    ["PATCH /admin/courses/:id/reorder", reorderRoute.PATCH, "PATCH"],
    ["POST /admin/modules", modulesRoute.POST, "POST"],
    ["PATCH /admin/modules/:id", moduleRoute.PATCH, "PATCH"],
    ["DELETE /admin/modules/:id", moduleRoute.DELETE, "DELETE"],
    ["POST /admin/lessons", lessonsRoute.POST, "POST"],
    ["PATCH /admin/lessons/:id", lessonRoute.PATCH, "PATCH"],
    ["DELETE /admin/lessons/:id", lessonRoute.DELETE, "DELETE"],
    ["POST /admin/lessons/:id/summary", summaryRoute.POST, "POST"],
    ["GET /admin/students", studentsRoute.GET, "GET"],
  ];

  it.each(endpoints)("%s → 401 anonymous, 403 student", async (_name, handler, method) => {
    const body = method === "GET" || method === "DELETE" ? undefined : { title: "Qualquer coisa" };
    as("anon");
    let res = await call(handler, method, { body });
    expect(res.status).toBe(401);
    as("student");
    res = await call(handler, method, { body });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: "FORBIDDEN" } });
  });
});

describe("validation", () => {
  it("rejects bad input with 400 { error: { code, message } }", async () => {
    as("admin");
    const cases: Array<[unknown, string, { id?: string; body?: unknown }]> = [
      [coursesRoute.POST, "POST", { body: { title: "x", track: "flow", level: "beginner" } }],
      [coursesRoute.POST, "POST", { body: { title: "Curso válido", track: "nope", level: "beginner" } }],
      [coursesRoute.POST, "POST", { body: "{not json" }],
      [coursesRoute.POST, "POST", { body: { title: "Curso válido", track: "flow", level: "beginner", status: "published" } }],
      [courseRoute.PATCH, "PATCH", { id: "not-a-uuid", body: { title: "Outro título" } }],
      [courseRoute.PATCH, "PATCH", { body: {} }],
      [courseRoute.PATCH, "PATCH", { body: { starterQuestions: ["a1234", "b1234", "c1234", "d1234", "e1234", "f1234"] } }],
      [modulesRoute.POST, "POST", { body: { courseId: "nope", title: "Módulo" } }],
      [
        lessonsRoute.POST,
        "POST",
        { body: { moduleId: ZERO, title: "Aula", type: "video", videoUrl: "https://vimeo.com/123", durationMin: 5 } },
      ],
      [lessonsRoute.POST, "POST", { body: { moduleId: ZERO, title: "Aula", type: "text", durationMin: 0 } }],
      [reorderRoute.PATCH, "PATCH", { body: { modules: [{ id: "x", lessonIds: [] }] } }],
    ];
    for (const [handler, method, opts] of cases) {
      const res = await call(handler, method, opts);
      expect(res.status, JSON.stringify(opts)).toBe(400);
      const json = await res.json();
      expect(json.error.code).toBe("VALIDATION_ERROR");
      expect(typeof json.error.message).toBe("string");
    }
  });

  it("returns 404 for unknown ids", async () => {
    as("admin");
    expect((await call(courseRoute.GET, "GET")).status).toBe(404);
    expect((await call(moduleRoute.PATCH, "PATCH", { body: { title: "Novo nome" } })).status).toBe(404);
    expect((await call(lessonRoute.DELETE, "DELETE")).status).toBe(404);
  });
});

describe("course → module → lesson → reorder → publish", () => {
  it("runs the whole admin flow", async () => {
    as("admin");

    // Create course (draft, unique slug).
    let res = await call(coursesRoute.POST, "POST", {
      body: { title: `Curso de Teste Ação ${suffix}`, track: "focus", level: "intermediate", summary: "Resumo" },
    });
    expect(res.status).toBe(201);
    const { course } = await res.json();
    createdCourseIds.push(course.id);
    expect(course.status).toBe("draft");
    expect(course.slug).toBe(`curso-de-teste-acao-${suffix}`);

    res = await call(coursesRoute.POST, "POST", {
      body: { title: `Curso de Teste Ação ${suffix}`, track: "focus", level: "beginner" },
    });
    const dup = (await res.json()).course;
    createdCourseIds.push(dup.id);
    expect(dup.slug).toBe(`curso-de-teste-acao-${suffix}-2`);

    // Publishing an empty course is refused.
    res = await call(courseRoute.PATCH, "PATCH", { id: course.id, body: { status: "published" } });
    expect(res.status).toBe(400);

    // Two modules.
    const m1 = (await (await call(modulesRoute.POST, "POST", { body: { courseId: course.id, title: "Módulo A" } })).json()).module;
    const m2 = (await (await call(modulesRoute.POST, "POST", { body: { courseId: course.id, title: "Módulo B" } })).json()).module;
    expect([m1.position, m2.position]).toEqual([1, 2]);

    // Three lessons in A, one video in B (URL normalized to youtube-nocookie embed).
    const mk = async (moduleId: string, title: string, extra: object = {}) => {
      const r = await call(lessonsRoute.POST, "POST", {
        body: { moduleId, title, type: "text", contentMd: `# ${title}`, durationMin: 5, ...extra },
      });
      expect(r.status).toBe(201);
      return (await r.json()).lesson;
    };
    const a1 = await mk(m1.id, "Aula A1");
    const a2 = await mk(m1.id, "Aula A2");
    const a3 = await mk(m1.id, "Aula A3");
    const b1 = await mk(m2.id, "Aula B1", { type: "video", videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" });
    expect(a1.courseId).toBe(course.id);
    expect([a1.position, a2.position, a3.position, b1.position]).toEqual([1, 2, 3, 1]);
    expect(b1.videoUrl).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(regenerate).toHaveBeenCalledWith(a1.id);

    // Content edit triggers summary regeneration and bumps the course content version.
    const [before] = await db.select({ u: courses.updatedAt }).from(courses).where(eq(courses.id, course.id));
    regenerate.mockClear();
    res = await call(lessonRoute.PATCH, "PATCH", { id: a2.id, body: { contentMd: "Novo conteúdo" } });
    expect(res.status).toBe(200);
    expect(regenerate).toHaveBeenCalledWith(a2.id);
    const [after] = await db.select({ u: courses.updatedAt }).from(courses).where(eq(courses.id, course.id));
    expect(after.u.getTime()).toBeGreaterThanOrEqual(before.u.getTime());
    regenerate.mockClear();
    await call(lessonRoute.PATCH, "PATCH", { id: a2.id, body: { durationMin: 7 } });
    expect(regenerate).not.toHaveBeenCalled();

    // Switching to video without a URL is refused.
    res = await call(lessonRoute.PATCH, "PATCH", { id: a1.id, body: { type: "video" } });
    expect(res.status).toBe(400);

    // Move a lesson to position 1 inside its module.
    res = await call(lessonRoute.PATCH, "PATCH", { id: a3.id, body: { position: 1 } });
    expect(res.status).toBe(200);
    const order = async (moduleId: string) =>
      (await db.select({ id: lessons.id, p: lessons.position }).from(lessons).where(eq(lessons.moduleId, moduleId)))
        .sort((x, y) => x.p - y.p)
        .map((l) => l.id);
    expect(await order(m1.id)).toEqual([a3.id, a1.id, a2.id]);

    // Move module B to the top.
    res = await call(moduleRoute.PATCH, "PATCH", { id: m2.id, body: { position: 1 } });
    expect((await res.json()).module.position).toBe(1);

    // Full reorder: modules A, B; move A1 into B before B1.
    res = await call(reorderRoute.PATCH, "PATCH", {
      id: course.id,
      body: { modules: [{ id: m1.id, lessonIds: [a2.id, a3.id] }, { id: m2.id, lessonIds: [a1.id, b1.id] }] },
    });
    expect(res.status).toBe(200);
    const tree = (await res.json()).course;
    expect(tree.modules.map((m: { id: string }) => m.id)).toEqual([m1.id, m2.id]);
    expect(tree.modules[1].lessons.map((l: { id: string }) => l.id)).toEqual([a1.id, b1.id]);
    expect(tree.modules[1].lessons[0].moduleId).toBe(m2.id);

    // Incomplete reorder is rejected.
    res = await call(reorderRoute.PATCH, "PATCH", {
      id: course.id,
      body: { modules: [{ id: m1.id, lessonIds: [a2.id] }, { id: m2.id, lessonIds: [a1.id, b1.id] }] },
    });
    expect(res.status).toBe(400);

    // Publish, then it shows as published in the list.
    res = await call(courseRoute.PATCH, "PATCH", {
      id: course.id,
      body: { status: "published", starterQuestions: ["Qual é o tema da aula A1?"] },
    });
    expect(res.status).toBe(200);
    expect((await res.json()).course.status).toBe("published");
    const list = (await (await call(coursesRoute.GET, "GET")).json()).courses;
    const listed = list.find((c: { id: string }) => c.id === course.id);
    expect(listed).toMatchObject({ status: "published", modules: 2, lessons: 4, track: "focus" });

    // Delete lesson re-sequences; deleting module cascades.
    expect((await call(lessonRoute.DELETE, "DELETE", { id: a2.id })).status).toBe(204);
    expect(await order(m1.id)).toEqual([a3.id]);
    const [{ p }] = await db.select({ p: lessons.position }).from(lessons).where(eq(lessons.id, a3.id));
    expect(p).toBe(1);
    expect((await call(moduleRoute.DELETE, "DELETE", { id: m1.id })).status).toBe(204);
    const rest = await db.select({ id: modules.id, p: modules.position }).from(modules).where(eq(modules.courseId, course.id));
    expect(rest).toEqual([{ id: m2.id, p: 1 }]);

    // Delete course requires confirmation.
    expect((await call(courseRoute.DELETE, "DELETE", { id: dup.id })).status).toBe(400);
    expect((await call(courseRoute.DELETE, "DELETE", { id: dup.id, query: `confirm=${dup.slug}` })).status).toBe(204);
    expect((await call(courseRoute.GET, "GET", { id: dup.id })).status).toBe(404);
  });
});

describe("students", () => {
  it("lists students with search and pagination", async () => {
    as("admin");
    const req = new Request(`http://localhost/api/v1/admin/students?q=${encodeURIComponent(STUDENT.email)}&pageSize=5`);
    const res = await (studentsRoute.GET as unknown as (r: Request, c: unknown) => Promise<Response>)(req, {});
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.total).toBe(1);
    expect(data.items[0]).toMatchObject({ email: STUDENT.email, enrollments: 0, completedCourses: 0, courses: [] });
    expect(data.page).toBe(1);
    expect(data.stats.students).toBeGreaterThan(0);
  });
});

describe("localized editing", () => {
  it("writes *_en columns when the locale is English; creates fill both languages", async () => {
    as("admin");
    let res = await call(coursesRoute.POST, "POST", {
      body: { title: `Curso Bilíngue ${suffix}`, track: "flow", level: "beginner", summary: "Resumo pt" },
    });
    expect(res.status).toBe(201);
    const { course } = await res.json();
    createdCourseIds.push(course.id);
    let [row] = await db.select().from(courses).where(eq(courses.id, course.id));
    expect(row).toMatchObject({ title: `Curso Bilíngue ${suffix}`, titleEn: `Curso Bilíngue ${suffix}`, summaryEn: "Resumo pt" });

    res = await call(modulesRoute.POST, "POST", { body: { courseId: course.id, title: "Módulo um" } });
    const mod = (await res.json()).module;
    res = await call(lessonsRoute.POST, "POST", {
      body: { moduleId: mod.id, title: "Aula um", type: "text", contentMd: "Conteúdo", durationMin: 5 },
    });
    const lesson = (await res.json()).lesson;
    const [lrow] = await db.select().from(lessons).where(eq(lessons.id, lesson.id));
    expect(lrow).toMatchObject({ titleEn: "Aula um", contentMdEn: "Conteúdo" });

    reqLocale.current = "en";
    res = await call(courseRoute.PATCH, "PATCH", { id: course.id, body: { title: `Bilingual Course ${suffix}` } });
    expect(res.status).toBe(200);
    expect((await res.json()).course.title).toBe(`Bilingual Course ${suffix}`);
    [row] = await db.select().from(courses).where(eq(courses.id, course.id));
    expect(row.title).toBe(`Curso Bilíngue ${suffix}`);
    expect(row.titleEn).toBe(`Bilingual Course ${suffix}`);

    expect((await call(moduleRoute.PATCH, "PATCH", { id: mod.id, body: { title: "Module one" } })).status).toBe(200);
    regenerate.mockClear();
    expect((await call(lessonRoute.PATCH, "PATCH", { id: lesson.id, body: { title: "Lesson one" } })).status).toBe(200);
    expect(regenerate).not.toHaveBeenCalled(); // the AI summary follows the Portuguese source
    const [mrow] = await db.select().from(modules).where(eq(modules.id, mod.id));
    expect(mrow).toMatchObject({ title: "Módulo um", titleEn: "Module one" });

    res = await call(courseRoute.GET, "GET", { id: course.id });
    const tree = (await res.json()).course;
    expect(tree.title).toBe(`Bilingual Course ${suffix}`);
    expect(tree.modules[0].title).toBe("Module one");
    expect(tree.modules[0].lessons[0].title).toBe("Lesson one");

    reqLocale.current = "pt";
    res = await call(courseRoute.GET, "GET", { id: course.id });
    expect((await res.json()).course.title).toBe(`Curso Bilíngue ${suffix}`);
  });
});

describe("demo guest admins", () => {
  const GUEST = { email: `adm.guest.${suffix}@exemplo.com`, password: "senha-teste-123", name: "Visitante" };
  const GUEST2 = { email: `adm.guest2.${suffix}@exemplo.com`, password: "senha-teste-123", name: "Visitante 2" };

  beforeAll(async () => {
    for (const g of [GUEST, GUEST2]) {
      await auth.api.signUpEmail({ body: g });
      await db.update(user).set({ role: "admin", isGuest: true }).where(eq(user.email, g.email));
    }
    cookieFor.guest = await signIn(GUEST.email, GUEST.password);
    cookieFor.guest2 = await signIn(GUEST2.email, GUEST2.password);
  });

  afterAll(async () => {
    const guests = await db.select({ id: user.id }).from(user).where(inArray(user.email, [GUEST.email, GUEST2.email]));
    if (guests.length) await db.delete(courses).where(inArray(courses.createdBy, guests.map((g) => g.id)));
    await db.delete(user).where(inArray(user.email, [GUEST.email, GUEST2.email]));
  });

  it("edit only their own courses, never publish, and don't see other guests' drafts", async () => {
    // A course from a real admin: visible to guests, but read-only for them.
    as("admin");
    let res = await call(coursesRoute.POST, "POST", {
      body: { title: `Curso Real ${suffix}`, track: "focus", level: "beginner" },
    });
    const real = (await res.json()).course;
    createdCourseIds.push(real.id);
    res = await call(modulesRoute.POST, "POST", { body: { courseId: real.id, title: "Módulo real" } });
    const realModule = (await res.json()).module;

    as("guest");
    res = await call(courseRoute.PATCH, "PATCH", { id: real.id, body: { title: "Hackeado" } });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({
      error: { code: "DEMO_READ_ONLY", message: "Na demonstração, só é possível editar cursos criados por você." },
    });
    expect((await call(modulesRoute.POST, "POST", { body: { courseId: real.id, title: "Novo módulo" } })).status).toBe(403);
    expect((await call(moduleRoute.PATCH, "PATCH", { id: realModule.id, body: { title: "Outro" } })).status).toBe(403);
    expect((await call(moduleRoute.DELETE, "DELETE", { id: realModule.id })).status).toBe(403);
    expect(
      (await call(courseRoute.DELETE, "DELETE", { id: real.id, query: `confirm=${real.slug}` })).status,
    ).toBe(403);

    // Their own course: editable, but publishing is disabled.
    res = await call(coursesRoute.POST, "POST", {
      body: { title: `Curso do Visitante ${suffix}`, track: "flow", level: "beginner" },
    });
    expect(res.status).toBe(201);
    const own = (await res.json()).course;
    expect((await call(courseRoute.PATCH, "PATCH", { id: own.id, body: { summary: "Meu resumo" } })).status).toBe(200);
    res = await call(modulesRoute.POST, "POST", { body: { courseId: own.id, title: "Meu módulo" } });
    expect(res.status).toBe(201);
    const ownModule = (await res.json()).module;
    res = await call(lessonsRoute.POST, "POST", {
      body: { moduleId: ownModule.id, title: "Minha aula", type: "text", contentMd: "Texto", durationMin: 3 },
    });
    expect(res.status).toBe(201);
    res = await call(courseRoute.PATCH, "PATCH", { id: own.id, body: { status: "published" } });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({
      error: { code: "DEMO_READ_ONLY", message: "Na demonstração, publicar cursos está desabilitado." },
    });

    let list = (await (await call(coursesRoute.GET, "GET")).json()).courses as Array<{ id: string }>;
    expect(list.map((c) => c.id)).toEqual(expect.arrayContaining([real.id, own.id]));

    // Another guest sees the real course but not the first guest's draft.
    as("guest2");
    list = (await (await call(coursesRoute.GET, "GET")).json()).courses;
    expect(list.some((c) => c.id === real.id)).toBe(true);
    expect(list.some((c) => c.id === own.id)).toBe(false);
    expect((await call(courseRoute.GET, "GET", { id: own.id })).status).toBe(404);

    // Real admins are unaffected and still see the guest's draft.
    as("admin");
    list = (await (await call(coursesRoute.GET, "GET")).json()).courses;
    expect(list.some((c) => c.id === own.id)).toBe(true);
    expect((await call(courseRoute.PATCH, "PATCH", { id: own.id, body: { title: `Revisado ${suffix}` } })).status).toBe(
      200,
    );
  });

  it("are left out of the admin student list", async () => {
    await db.update(user).set({ role: "student" }).where(eq(user.email, GUEST2.email));
    as("admin");
    const req = new Request(`http://localhost/api/v1/admin/students?q=${encodeURIComponent(GUEST2.email)}`);
    const res = await (studentsRoute.GET as unknown as (r: Request, c: unknown) => Promise<Response>)(req, {});
    expect((await res.json()).total).toBe(0);
  });
});
