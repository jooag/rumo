/**
 * Tutor pipeline (SPEC M4) against the real Postgres + Redis (compose).
 * Calls the route handlers and startTutorTurn directly, with a mocked
 * `next/headers` carrying the session cookie; the Gemini models are
 * `MockLanguageModelV4`s (no API calls). Creates its own users, track, course,
 * module and lessons, and removes them afterwards.
 */
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const reqHeaders = { current: new Headers() };
/** Value of the rumo-locale cookie seen by getRequestLocale() (undefined = no cookie → Accept-Language → pt). */
const reqLocale: { current: string | undefined } = { current: undefined };

vi.mock("next/headers", () => ({
  headers: async () => reqHeaders.current,
  cookies: async () => ({
    get: (name: string) => (name === "rumo-locale" && reqLocale.current ? { name, value: reqLocale.current } : undefined),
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

const { MockLanguageModelV4 } = await import("ai/test");
const { simulateReadableStream } = await import("ai");
const { auth } = await import("@/server/auth/auth");
const { getSession } = await import("@/server/auth/guards");
const { db } = await import("@/server/db");
const { courses, enrollments, lessons, modules, tutorMessages, tracks, user } = await import("@/server/db/schema");
const { redis, closeRedis } = await import("@/server/cache/redis");
const { TUTOR_ANSWER_PREFIX } = await import("@/server/cache/keys");
const { REFUSAL_MESSAGE } = await import("@/server/ai/prompts");
const { USER_LIMIT, GUEST_TUTOR_QUESTION_CAP } = await import("@/server/ai/tutor");
const route = await import("@/app/api/v1/tutor/[courseId]/messages/route");
const globalRoute = await import("@/app/api/v1/tutor/global/messages/route");

const suffix = Date.now().toString(36);
const STUDENT = { email: `tut.student.${suffix}@exemplo.com`, password: "senha-teste-123", name: "Aluno Tutor Teste" };
const OUTSIDER = { email: `tut.outsider.${suffix}@exemplo.com`, password: "senha-teste-123", name: "Aluno De Fora" };
const ADMIN = { email: `tut.admin.${suffix}@exemplo.com`, password: "senha-teste-123", name: "Admin Tutor Teste" };
const GUEST = { email: `tut.guest.${suffix}@exemplo.com`, password: "senha-teste-123", name: "Visitante Tutor Teste" };
const cookieFor: Record<string, string> = {};

const LESSON_1 = "11111111-1111-4111-8111-111111111111";
const LESSON_2 = "22222222-2222-4222-8222-222222222222";
const UNKNOWN_LESSON = "99999999-9999-4999-8999-999999999999";
const CONTENT_1 = "## Janela de contexto\n\nA **janela de contexto** é a quantidade máxima de tokens que o modelo considera de uma vez.";
const CONTENT_2 = "Temperatura controla a aleatoriedade: valores perto de 0 deixam as respostas mais previsíveis.";
const QUOTE_1 = "quantidade máxima de tokens";
const QUOTE_2 = "Temperatura controla a aleatoriedade";

const SLUG = `tut-course-${suffix}`;
let courseId = "";
let studentId = "";
let outsiderId = "";

async function signIn(email: string, password: string): Promise<string> {
  const res = await auth.api.signInEmail({ body: { email, password }, asResponse: true });
  expect(res.status).toBe(200);
  return res.headers.getSetCookie().find((c) => c.includes("session_token"))!.split(";")[0];
}

type Who = "anon" | "student" | "outsider" | "admin" | "guest";
function as(who: Who) {
  reqHeaders.current = new Headers(who === "anon" ? {} : { cookie: cookieFor[who] });
}

async function sessionOf(who: Exclude<Who, "anon">) {
  const previous = reqHeaders.current;
  as(who);
  const session = await getSession();
  reqHeaders.current = previous;
  if (!session) throw new Error(`no session for ${who}`);
  return session;
}

type Ctx = { params: Promise<{ courseId: string }> };

async function post(body: unknown, courseOverride?: string): Promise<Response> {
  const req = new Request("http://localhost/api/v1/tutor/x/messages", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return route.POST(req, { params: Promise.resolve({ courseId: courseOverride ?? courseId }) } satisfies Ctx);
}

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 20, text: 20, reasoning: undefined },
};

/** Streams a JSON object as text deltas (the structured-output wire format). */
function objectStream(value: unknown): ReadableStream {
  return simulateReadableStream({
    chunks: [
      { type: "text-start", id: "t-1" },
      { type: "text-delta", id: "t-1", delta: JSON.stringify(value) },
      { type: "text-end", id: "t-1" },
      { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage },
    ],
  });
}

/** One answered turn citing LESSON_1 with a verbatim quote. */
function answeredModel(answer = "A janela de contexto limita quantos tokens o modelo considera."): InstanceType<typeof MockLanguageModelV4> {
  return new MockLanguageModelV4({
    doStream: async () => ({
      stream: objectStream({
        status: "answered",
        answer,
        citations: [{ lesson_id: LESSON_1, quote: QUOTE_1 }],
      }),
    }),
  });
}

/** Router call (generateText): returns a fixed lesson id list. */
function routerMock(ids: string[]): InstanceType<typeof MockLanguageModelV4> {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text: JSON.stringify({ lesson_ids: ids }) }],
      finishReason: { unified: "stop", raw: undefined },
      usage,
      warnings: [],
    }),
  });
}

type Event = Record<string, unknown>;

async function collect(stream: Promise<AsyncIterable<unknown>>): Promise<Event[]> {
  const events: Event[] = [];
  for await (const event of await stream) events.push(event as Event);
  return events;
}

function finalOf(events: Event[]) {
  return events.find((e) => e.type === "final") as
    | { message: { content: string; refused: boolean; citations: Array<{ lessonId: string; quote?: string }> } }
    | undefined;
}

async function clearTutorRows() {
  await db.delete(tutorMessages).where(eq(tutorMessages.courseId, courseId));
  const keys = await scanKeys(`${TUTOR_ANSWER_PREFIX}*`);
  if (keys.length) await redis.unlink(...keys);
  // The global RPM limiter (env: 8/min) would trip across many small tests.
  await redis.unlink("tutor:rpm:global");
}

async function scanKeys(pattern: string): Promise<string[]> {
  const found: string[] = [];
  let cursor = "0";
  do {
    const [next, batch] = await redis.scan(cursor, "MATCH", pattern, "COUNT", 100);
    cursor = next;
    found.push(...batch);
  } while (cursor !== "0");
  return found;
}

beforeAll(async () => {
  await auth.api.signUpEmail({ body: STUDENT });
  await auth.api.signUpEmail({ body: OUTSIDER });
  await auth.api.signUpEmail({ body: ADMIN });
  await auth.api.signUpEmail({ body: GUEST });
  // Guests are created by the demo endpoint with a direct insert; here the flag is set before sign-in.
  await db.update(user).set({ isGuest: true }).where(eq(user.email, GUEST.email));
  const [adminRow] = await db.select({ id: user.id }).from(user).where(eq(user.email, ADMIN.email));
  await db.update(user).set({ role: "admin" }).where(eq(user.email, ADMIN.email));
  cookieFor.student = await signIn(STUDENT.email, STUDENT.password);
  cookieFor.outsider = await signIn(OUTSIDER.email, OUTSIDER.password);
  cookieFor.admin = await signIn(ADMIN.email, ADMIN.password);
  cookieFor.guest = await signIn(GUEST.email, GUEST.password);
  const [studentRow] = await db.select({ id: user.id }).from(user).where(eq(user.email, STUDENT.email));
  const [outsiderRow] = await db.select({ id: user.id }).from(user).where(eq(user.email, OUTSIDER.email));
  studentId = studentRow.id;
  outsiderId = outsiderRow.id;

  const [track] = await db
    .insert(tracks)
    .values({ slug: `tut-track-${suffix}`, name: "Trilha Teste", tagline: "t", description: "d", position: 99, color: "focus" })
    .returning({ id: tracks.id });
  const [course] = await db
    .insert(courses)
    .values({
      trackId: track.id,
      positionInTrack: 0,
      slug: SLUG,
      title: "Curso do Teste de Tutor",
      summary: "s",
      descriptionMd: "d",
      level: "beginner",
      status: "published",
      createdBy: adminRow.id,
      starterQuestions: ["O que é a janela de contexto?"],
    })
    .returning({ id: courses.id });
  courseId = course.id;
  const [module] = await db
    .insert(modules)
    .values({ courseId, title: "Módulo 1", position: 1 })
    .returning({ id: modules.id });
  await db.insert(lessons).values([
    { id: LESSON_1, moduleId: module.id, courseId, position: 1, title: "Janela de contexto", type: "text", contentMd: CONTENT_1, durationMin: 5 },
    { id: LESSON_2, moduleId: module.id, courseId, position: 2, title: "Temperatura", type: "text", contentMd: CONTENT_2, durationMin: 5 },
  ]);
  await db.insert(enrollments).values({ userId: studentId, courseId });
});

afterAll(async () => {
  await db.delete(courses).where(eq(courses.id, courseId));
  await db.delete(tracks).where(eq(tracks.slug, `tut-track-${suffix}`));
  await db.delete(user).where(inArray(user.email, [STUDENT.email, OUTSIDER.email, ADMIN.email, GUEST.email]));
  await closeRedis();
});

beforeEach(() => {
  as("anon");
  reqLocale.current = undefined;
});

describe("authorization and input checks (no model call)", () => {
  it("401 anonymous", async () => {
    const res = await post({ message: "oi" });
    expect(res.status).toBe(401);
  });

  it("404 unknown course and invalid courseId", async () => {
    as("student");
    expect((await post({ message: "oi" }, UNKNOWN_LESSON)).status).toBe(404);
    expect((await post({ message: "oi" }, "not-a-uuid")).status).toBe(404);
  });

  it("403 student not enrolled", async () => {
    as("outsider");
    const res = await post({ message: "oi" });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: "NOT_ENROLLED" } });
  });

  it("400 empty and over-1000-char messages", async () => {
    as("student");
    for (const message of ["", "   ", "x".repeat(1001)]) {
      const res = await post({ message });
      expect(res.status, JSON.stringify(message.slice(0, 8))).toBe(400);
      const body = (await res.json()) as { error: { code: string } };
      expect(body.error.code).toBe(message.trim() ? "MESSAGE_TOO_LONG" : "EMPTY_MESSAGE");
    }
  });

  it("400 on a non-JSON body", async () => {
    as("student");
    expect((await post("{nope")).status).toBe(400);
  });

  it("GET history: 403 for a non-enrolled student, 200 for the enrolled one", async () => {
    const req = new Request("http://localhost/api/v1/tutor/x/messages");
    const ctx = { params: Promise.resolve({ courseId }) } satisfies Ctx;
    as("outsider");
    expect((await route.GET(req, ctx)).status).toBe(403);
    as("student");
    const res = await route.GET(req, ctx);
    expect(res.status).toBe(200);
    expect(Array.isArray(((await res.json()) as { messages: unknown[] }).messages)).toBe(true);
  });
});

describe("grounding, refusal and persistence (full-context tier)", () => {
  beforeEach(clearTutorRows);

  it("streams deltas, then the validated answer with citation chips, and persists both messages", async () => {
    as("student");
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const events = await collect(
      startTutorTurn({
        session: await sessionOf("student"),
        courseId,
        message: "O que é a janela de contexto?",
        models: { tutor: answeredModel() },
      }),
    );

    // deltas streamed before the final (validated) event
    expect(events.find((e) => e.type === "delta")).toMatchObject({ text: expect.any(String) as string });
    const final = finalOf(events);
    expect(final?.message.refused).toBe(false);
    expect(final?.message.citations).toEqual([
      { lessonId: LESSON_1, lessonTitle: "Janela de contexto", courseSlug: SLUG, courseTitle: "Curso do Teste de Tutor", quote: QUOTE_1 },
    ]);

    const rows = await db.select().from(tutorMessages).where(eq(tutorMessages.courseId, courseId));
    expect(rows.filter((r) => r.role === "user").map((r) => r.content)).toEqual(["O que é a janela de contexto?"]);
    const assistant = rows.find((r) => r.role === "assistant");
    expect(assistant?.refused).toBe(false);
    expect(assistant?.citedLessonIds).toEqual([LESSON_1]);
    expect(assistant?.inputTokens).toBeGreaterThan(0);
    expect(assistant?.outputTokens).toBeGreaterThan(0);
  });

  it("replaces the answer with the fixed refusal when the quote is not in the lesson", async () => {
    as("student");
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const hallucinating = new MockLanguageModelV4({
      doStream: async () => ({
        stream: objectStream({
          status: "answered",
          answer: "Paris é a capital da França.",
          citations: [{ lesson_id: LESSON_1, quote: "texto que não existe na aula" }],
        }),
      }),
    });
    const events = await collect(
      startTutorTurn({ session: await sessionOf("student"), courseId, message: "Qual a capital da França?", models: { tutor: hallucinating } }),
    );
    const final = finalOf(events);
    expect(final?.message.content).toBe(REFUSAL_MESSAGE);
    expect(final?.message.refused).toBe(true);
    expect(final?.message.citations).toEqual([]);
    const [assistant] = await db
      .select()
      .from(tutorMessages)
      .where(and(eq(tutorMessages.courseId, courseId), eq(tutorMessages.role, "assistant")))
      .orderBy(desc(tutorMessages.createdAt))
      .limit(1);
    expect(assistant?.refused).toBe(true);
  });

  it("drops citations whose lesson was not sent in this request", async () => {
    as("student");
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const mixed = new MockLanguageModelV4({
      doStream: async () => ({
        stream: objectStream({
          status: "answered",
          answer: "Mistura de citações.",
          citations: [
            { lesson_id: LESSON_1, quote: QUOTE_1 },
            { lesson_id: UNKNOWN_LESSON, quote: QUOTE_1 },
          ],
        }),
      }),
    });
    const events = await collect(
      startTutorTurn({ session: await sessionOf("student"), courseId, message: "Cite as aulas", models: { tutor: mixed } }),
    );
    expect(finalOf(events)?.message.citations.map((c) => c.lessonId)).toEqual([LESSON_1]);
  });

  it("status not_found → refusal and no model text ever streams", async () => {
    as("student");
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const notFound = new MockLanguageModelV4({
      doStream: async () => ({ stream: objectStream({ status: "not_found", answer: "", citations: [] }) }),
    });
    const events = await collect(
      startTutorTurn({ session: await sessionOf("student"), courseId, message: "algo fora do escopo", models: { tutor: notFound } }),
    );
    const final = finalOf(events);
    expect(final?.message.refused).toBe(true);
    expect(final?.message.content).toBe(REFUSAL_MESSAGE);
    expect(events.some((e) => e.type === "delta")).toBe(false);
  });
});

describe("routed tier", () => {
  beforeEach(clearTutorRows);

  it("routes, answers, and drops out-of-scope ids the router returned", async () => {
    as("student");
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const answerModel = new MockLanguageModelV4({
      doStream: async () => ({
        stream: objectStream({
          status: "answered",
          answer: "Resposta roteada.",
          // The model echoes the router's list; the server must drop the unknown id.
          citations: [
            { lesson_id: LESSON_2, quote: QUOTE_2 },
            { lesson_id: UNKNOWN_LESSON, quote: QUOTE_2 },
          ],
        }),
      }),
    });
    const events = await collect(
      startTutorTurn({
        session: await sessionOf("student"),
        courseId,
        message: "Como a temperatura afeta as respostas?",
        forceTier: "routed",
        models: { tutor: answerModel, router: routerMock([LESSON_2, UNKNOWN_LESSON]) },
      }),
    );
    const final = finalOf(events);
    expect(final?.message.refused).toBe(false);
    expect(final?.message.citations.map((c) => c.lessonId)).toEqual([LESSON_2]);
  });

  it("router finds nothing → refusal without an answer call", async () => {
    as("student");
    const { startTutorTurn } = await import("@/server/ai/tutor");
    let answerCalls = 0;
    const answerModel = new MockLanguageModelV4({
      doStream: async () => {
        answerCalls++;
        return { stream: objectStream({ status: "answered", answer: "não deveria", citations: [] }) };
      },
    });
    const events = await collect(
      startTutorTurn({
        session: await sessionOf("student"),
        courseId,
        message: "nada a ver",
        forceTier: "routed",
        models: { tutor: answerModel, router: routerMock([]) },
      }),
    );
    expect(finalOf(events)?.message.content).toBe(REFUSAL_MESSAGE);
    expect(answerCalls).toBe(0); // the answer call was skipped entirely
  });
});

describe("answer cache (first-turn questions, TTL 24h)", () => {
  beforeEach(async () => {
    await clearTutorRows();
    await db.delete(enrollments).where(eq(enrollments.userId, outsiderId));
  });

  it("a repeated first-turn question is served from Redis without a second model call", async () => {
    as("student");
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const session = await sessionOf("student");
    let calls = 0;
    const model = new MockLanguageModelV4({
      doStream: async () => {
        calls++;
        return {
          stream: objectStream({ status: "answered", answer: "Do cache.", citations: [{ lesson_id: LESSON_1, quote: QUOTE_1 }] }),
        };
      },
    });

    const first = await collect(startTutorTurn({ session, courseId, message: "O que é a janela de contexto?", models: { tutor: model } }));
    expect(first.find((e) => e.type === "start")).toMatchObject({ cached: false });
    expect(calls).toBe(1);

    // Another enrolled user with an empty history asks the same (normalized) question.
    await db.insert(enrollments).values({ userId: outsiderId, courseId });
    const second = await collect(
      startTutorTurn({
        session: await sessionOf("outsider"),
        courseId,
        message: "  o que é a janela de contexto?? ",
        models: { tutor: model },
      }),
    );
    expect(second.find((e) => e.type === "start")).toMatchObject({ cached: true });
    expect(finalOf(second)?.message.content).toBe("Do cache.");
    expect(calls).toBe(1);
  });

  it("a follow-up turn (history exists) bypasses the cache", async () => {
    as("student");
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const session = await sessionOf("student");
    let calls = 0;
    const model = new MockLanguageModelV4({
      doStream: async () => {
        calls++;
        return {
          stream: objectStream({ status: "answered", answer: `Resposta ${calls}.`, citations: [{ lesson_id: LESSON_1, quote: QUOTE_1 }] }),
        };
      },
    });
    await collect(startTutorTurn({ session, courseId, message: "primeira pergunta", models: { tutor: model } }));
    const second = await collect(startTutorTurn({ session, courseId, message: "segunda pergunta", models: { tutor: model } }));
    expect(second.find((e) => e.type === "start")).toMatchObject({ cached: false });
    expect(finalOf(second)?.message.content).toBe("Resposta 2.");
    expect(calls).toBe(2);
  });
});

describe("per-user rate limit (20/hour, fail closed)", () => {
  it("429 with retry-after once the sliding window is full", async () => {
    as("student");
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const session = await sessionOf("student");
    const key = `tutor:rl:${session.user.id}`;
    await redis.unlink(key);

    // Fill the window directly in Redis (one ZADD member per past request).
    const now = Date.now();
    for (let i = 0; i < USER_LIMIT.limit; i++) {
      await redis.zadd(key, now - i, `seed-${i}`);
    }
    await redis.expire(key, 3600);

    await expect(startTutorTurn({ session, courseId, message: "mais uma" })).rejects.toMatchObject({
      status: 429,
      code: "RATE_LIMITED",
      retryAfterSeconds: expect.any(Number) as number,
    });
    await redis.unlink(key);
  });
});

describe("global tutor (scope = every enrolled course, always routed)", () => {
  // A second course the student IS enrolled in, and a third one they are NOT.
  const LESSON_4 = "44444444-4444-4444-8444-444444444444"; // enrolled course B
  const LESSON_3 = "33333333-3333-4333-8333-333333333333"; // NOT enrolled (course C)
  const CONTENT_4 = "Few-shot significa dar ao modelo alguns exemplos do formato esperado antes da tarefa.";
  const QUOTE_4 = "dar ao modelo alguns exemplos do formato esperado";
  const CONTENT_3 = "Conteúdo de um curso em que o aluno não está matriculado.";
  const extraCourseIds: string[] = [];

  async function addCourse(title: string, lessonId: string, content: string, enroll: boolean) {
    const [track] = await db.select({ id: tracks.id }).from(tracks).where(eq(tracks.slug, `tut-track-${suffix}`));
    const [c] = await db
      .insert(courses)
      .values({
        trackId: track.id,
        positionInTrack: extraCourseIds.length + 1,
        slug: `tut-global-${extraCourseIds.length}-${suffix}`,
        title,
        summary: "s",
        descriptionMd: "d",
        level: "beginner",
        status: "published",
      })
      .returning({ id: courses.id });
    extraCourseIds.push(c.id);
    const [m] = await db.insert(modules).values({ courseId: c.id, title: "M", position: 1 }).returning({ id: modules.id });
    await db
      .insert(lessons)
      .values({ id: lessonId, moduleId: m.id, courseId: c.id, position: 1, title: `Aula de ${title}`, type: "text", contentMd: content, durationMin: 5 });
    if (enroll) await db.insert(enrollments).values({ userId: studentId, courseId: c.id });
  }

  beforeAll(async () => {
    await addCourse("Curso B do Tutor Global", LESSON_4, CONTENT_4, true);
    await addCourse("Curso C Sem Matrícula", LESSON_3, CONTENT_3, false);
  });

  afterAll(async () => {
    await db.delete(courses).where(inArray(courses.id, extraCourseIds));
  });

  beforeEach(async () => {
    await clearTutorRows();
    await db.delete(tutorMessages).where(and(inArray(tutorMessages.userId, [studentId, outsiderId]), isNull(tutorMessages.courseId)));
  });

  /** Records the text of every prompt the mocked model receives. */
  function capturing<T extends object>(model: T, sink: string[]): T {
    const m = model as unknown as { doStream?: (o: { prompt: unknown }) => unknown; doGenerate?: (o: { prompt: unknown }) => unknown };
    for (const key of ["doStream", "doGenerate"] as const) {
      const original = m[key]?.bind(m);
      if (original) m[key] = (o) => (sink.push(JSON.stringify(o.prompt)), original(o));
    }
    return model;
  }

  it("403 NO_ENROLLMENTS for a student with no course", async () => {
    as("outsider");
    const req = new Request("http://localhost/api/v1/tutor/global/messages", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: "oi" }),
    });
    const res = await globalRoute.POST(req, { params: Promise.resolve({}) });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: "NO_ENROLLMENTS" } });
  });

  it("routes over enrolled courses only, cites across courses, drops lessons outside the scope", async () => {
    as("student");
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const routerPrompts: string[] = [];
    const answerPrompts: string[] = [];
    // The router (wrongly) also returns a lesson from the course the student is NOT enrolled in.
    const router = capturing(routerMock([LESSON_4, LESSON_3]), routerPrompts);
    const answer = capturing(
      new MockLanguageModelV4({
        doStream: async () => ({
          stream: objectStream({
            status: "answered",
            answer: "Few-shot é dar exemplos ao modelo.",
            citations: [
              { lesson_id: LESSON_4, quote: QUOTE_4 },
              { lesson_id: LESSON_3, quote: "Conteúdo de um curso" },
            ],
          }),
        }),
      }),
      answerPrompts,
    );
    const events = await collect(
      startTutorTurn({
        session: await sessionOf("student"),
        scope: { kind: "global" },
        message: "O que é few-shot?",
        models: { tutor: answer, router },
      }),
    );

    // Always routed, even though this small scope would fit in full context.
    expect(routerPrompts).toHaveLength(1);
    // The router catalog has the enrolled courses' lessons and never the other course's.
    expect(routerPrompts[0]).toContain(LESSON_1);
    expect(routerPrompts[0]).toContain(LESSON_4);
    expect(routerPrompts[0]).not.toContain(LESSON_3);
    // The answer prompt names the global scope and only carries in-scope lessons.
    expect(answerPrompts[0]).toContain("dos cursos em que o aluno está matriculado");
    expect(answerPrompts[0]).toContain(LESSON_4);
    expect(answerPrompts[0]).not.toContain(LESSON_3);

    const final = finalOf(events);
    expect(final?.message.refused).toBe(false);
    expect(final?.message.citations).toEqual([
      expect.objectContaining({ lessonId: LESSON_4, courseTitle: "Curso B do Tutor Global", quote: QUOTE_4 }),
    ]);

    // Stored in the global thread (course_id NULL), not in any course thread.
    const rows = await db
      .select()
      .from(tutorMessages)
      .where(and(eq(tutorMessages.userId, studentId), isNull(tutorMessages.courseId)));
    expect(rows.map((r) => r.role).sort()).toEqual(["assistant", "user"]);
  });

  it("refuses with the global wording when the router finds nothing", async () => {
    as("student");
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const { GLOBAL_REFUSAL_MESSAGE } = await import("@/server/ai/prompts");
    const events = await collect(
      startTutorTurn({
        session: await sessionOf("student"),
        scope: { kind: "global" },
        message: "Qual é a capital da Austrália?",
        models: { router: routerMock([]), tutor: answeredModel() },
      }),
    );
    expect(finalOf(events)?.message).toMatchObject({ refused: true, content: GLOBAL_REFUSAL_MESSAGE, citations: [] });
  });

  it("follow-ups: the router sees the student's previous questions (text only), not on the first turn", async () => {
    as("student");
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const session = await sessionOf("student");
    const routerPrompts: string[] = [];
    const turn = (message: string) =>
      collect(
        startTutorTurn({
          session,
          scope: { kind: "global" },
          message,
          models: {
            router: capturing(routerMock([LESSON_4]), routerPrompts),
            tutor: new MockLanguageModelV4({
              doStream: async () => ({
                stream: objectStream({
                  status: "answered",
                  answer: "Resposta do turno.",
                  citations: [{ lesson_id: LESSON_4, quote: QUOTE_4 }],
                }),
              }),
            }),
          },
        }),
      );

    await turn("O que é few-shot?");
    await turn("Me dá um exemplo disso.");

    expect(routerPrompts).toHaveLength(2);
    // The system prompt mentions the tag; only a sent block has the closing tag.
    expect(routerPrompts[0]).not.toContain("</previous_questions>");
    expect(routerPrompts[1]).toContain("</previous_questions>");
    expect(routerPrompts[1]).toContain("O que é few-shot?");
    // Only questions: the tutor's answers never go to the router.
    expect(routerPrompts[1]).not.toContain("Resposta do turno.");
  });

  it("keeps the global conversation separate from course conversations", async () => {
    as("student");
    const { startTutorTurn, listTutorHistory } = await import("@/server/ai/tutor");
    const session = await sessionOf("student");
    await collect(
      startTutorTurn({
        session,
        scope: { kind: "global" },
        message: "Pergunta global sobre few-shot",
        models: {
          router: routerMock([LESSON_4]),
          tutor: new MockLanguageModelV4({
            doStream: async () => ({
              stream: objectStream({ status: "answered", answer: "ok", citations: [{ lesson_id: LESSON_4, quote: QUOTE_4 }] }),
            }),
          }),
        },
      }),
    );

    const global = await listTutorHistory(session, { kind: "global" });
    const course = await listTutorHistory(session, { kind: "course", courseId });
    expect(global.map((m) => m.content)).toContain("Pergunta global sobre few-shot");
    expect(course.map((m) => m.content)).not.toContain("Pergunta global sobre few-shot");

    const res = await globalRoute.GET(new Request("http://localhost/api/v1/tutor/global/messages"), {
      params: Promise.resolve({}),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { messages: { content: string; citations: { courseTitle: string }[] }[] };
    const answerMsg = body.messages.find((m) => m.content === "ok");
    expect(answerMsg?.citations[0]?.courseTitle).toBe("Curso B do Tutor Global");
  });
});


describe("English locale (lesson text, answer language, refusal, cache)", () => {
  const CONTENT_1_EN =
    "## Context window\n\nThe **context window** is the maximum number of tokens the model considers at once.";
  const QUOTE_1_EN = "maximum number of tokens the model considers";

  beforeAll(async () => {
    await db
      .update(lessons)
      .set({ titleEn: "Context window", contentMdEn: CONTENT_1_EN })
      .where(eq(lessons.id, LESSON_1));
    await db.update(courses).set({ titleEn: "Tutor Test Course" }).where(eq(courses.id, courseId));
  });

  afterAll(async () => {
    await db.update(lessons).set({ titleEn: null, contentMdEn: null }).where(eq(lessons.id, LESSON_1));
    await db.update(courses).set({ titleEn: null }).where(eq(courses.id, courseId));
  });

  beforeEach(async () => {
    await clearTutorRows();
    await db.delete(enrollments).where(eq(enrollments.userId, outsiderId));
  });

  function capturingStream(value: unknown, sink: string[]) {
    return new MockLanguageModelV4({
      doStream: async (o) => {
        sink.push(JSON.stringify(o.prompt));
        return { stream: objectStream(value) };
      },
    });
  }

  it("sends the English lesson text, asks for an English answer and verifies quotes against that text", async () => {
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const prompts: string[] = [];
    const model = capturingStream(
      {
        status: "answered",
        answer: "The context window is how many tokens the model reads at once.",
        citations: [{ lesson_id: LESSON_1, quote: QUOTE_1_EN }],
      },
      prompts,
    );
    const events = await collect(
      startTutorTurn({
        session: await sessionOf("student"),
        courseId,
        message: "What is the context window?",
        locale: "en",
        models: { tutor: model },
      }),
    );

    expect(prompts[0]).toContain("maximum number of tokens the model considers at once");
    expect(prompts[0]).not.toContain("quantidade máxima de tokens");
    // Lesson without a translation falls back to Portuguese.
    expect(prompts[0]).toContain("Temperatura controla a aleatoriedade");
    expect(prompts[0]).toContain("Responda em inglês");
    expect(prompts[0]).toContain('do curso \\"Tutor Test Course\\"');

    const final = finalOf(events);
    expect(final?.message.refused).toBe(false);
    expect(final?.message.citations).toEqual([
      { lessonId: LESSON_1, lessonTitle: "Context window", courseSlug: SLUG, courseTitle: "Tutor Test Course", quote: QUOTE_1_EN },
    ]);
  });

  it("a Portuguese quote does not ground an English request (it is not in the text the model got) → English refusal", async () => {
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const model = new MockLanguageModelV4({
      doStream: async () => ({
        stream: objectStream({ status: "answered", answer: "Some answer.", citations: [{ lesson_id: LESSON_1, quote: QUOTE_1 }] }),
      }),
    });
    const events = await collect(
      startTutorTurn({ session: await sessionOf("student"), courseId, message: "context window?", locale: "en", models: { tutor: model } }),
    );
    expect(finalOf(events)?.message).toMatchObject({
      refused: true,
      content: "I couldn't find this in this course's content, so I don't know the answer.",
    });
  });

  it("global tutor refusal is English too", async () => {
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const events = await collect(
      startTutorTurn({
        session: await sessionOf("student"),
        scope: { kind: "global" },
        message: "What is the capital of Australia?",
        locale: "en",
        models: { router: routerMock([]), tutor: answeredModel() },
      }),
    );
    expect(finalOf(events)?.message.content).toBe("I couldn't find this in your courses' content, so I don't know the answer.");
    await db.delete(tutorMessages).where(and(eq(tutorMessages.userId, studentId), isNull(tutorMessages.courseId)));
  });

  it("route errors use the request locale (rumo-locale cookie)", async () => {
    as("student");
    reqLocale.current = "en";
    const res = await post({ message: "   " });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: "EMPTY_MESSAGE", message: "Write a question." } });
    reqLocale.current = undefined;
    expect(await (await post({ message: "   " })).json()).toMatchObject({ error: { message: "Escreva uma pergunta." } });
  });

  it("history citation chips use the localized lesson title", async () => {
    as("student");
    const { startTutorTurn, listTutorHistory } = await import("@/server/ai/tutor");
    const session = await sessionOf("student");
    await collect(startTutorTurn({ session, courseId, message: "O que é a janela de contexto?", models: { tutor: answeredModel() } }));
    const en = await listTutorHistory(session, { kind: "course", courseId }, "en");
    const pt = await listTutorHistory(session, { kind: "course", courseId }, "pt");
    expect(en.find((m) => m.role === "assistant")?.citations[0]?.lessonTitle).toBe("Context window");
    expect(pt.find((m) => m.role === "assistant")?.citations[0]?.lessonTitle).toBe("Janela de contexto");
  });

  it("the answer cache is per locale", async () => {
    const { startTutorTurn } = await import("@/server/ai/tutor");
    const session = await sessionOf("student");
    let calls = 0;
    const model = new MockLanguageModelV4({
      doStream: async () => {
        calls++;
        return {
          stream: objectStream({ status: "answered", answer: `Answer ${calls}.`, citations: [{ lesson_id: LESSON_1, quote: QUOTE_1_EN }] }),
        };
      },
    });
    const ask = async (locale: "pt" | "en") => {
      // Empty history each time, so the cache applies.
      await db.delete(tutorMessages).where(eq(tutorMessages.courseId, courseId));
      return collect(startTutorTurn({ session, courseId, message: "context window", locale, models: { tutor: model } }));
    };

    expect((await ask("en")).find((e) => e.type === "start")).toMatchObject({ cached: false });
    // Same question in Portuguese: a different cache entry (and a model call).
    expect((await ask("pt")).find((e) => e.type === "start")).toMatchObject({ cached: false });
    expect(calls).toBe(2);
    const again = await ask("en");
    expect(again.find((e) => e.type === "start")).toMatchObject({ cached: true });
    expect(finalOf(again)?.message.content).toBe("Answer 1.");
    expect(calls).toBe(2);

    const { answerCacheKey } = await import("@/server/ai/tutor");
    const at = new Date(0);
    expect(answerCacheKey("c", at, "v", "q", "en")).not.toBe(answerCacheKey("c", at, "v", "q", "pt"));
  });
});

describe("demo guests: total question cap", () => {
  let guestId = "";

  beforeAll(async () => {
    const [g] = await db.select({ id: user.id }).from(user).where(eq(user.email, GUEST.email));
    guestId = g.id;
    await db.insert(enrollments).values({ userId: guestId, courseId });
  });

  beforeEach(async () => {
    await clearTutorRows();
    await db.delete(tutorMessages).where(eq(tutorMessages.userId, guestId));
    await redis.unlink(`tutor:rl:${guestId}`);
  });

  /** Past questions (user rows), spread over the course thread and the global thread. */
  async function seedQuestions(n: number) {
    await db.insert(tutorMessages).values(
      Array.from({ length: n }, (_, i) => ({
        userId: guestId,
        courseId: i % 2 === 0 ? courseId : null,
        role: "user" as const,
        content: `pergunta ${i}`,
        createdAt: new Date(Date.now() - (n - i) * 1000),
      })),
    );
  }

  it(`429 DEMO_TUTOR_LIMIT after ${GUEST_TUTOR_QUESTION_CAP} questions (localized), counted across threads`, async () => {
    await seedQuestions(GUEST_TUTOR_QUESTION_CAP);
    as("guest");
    const res = await post({ message: "mais uma?" });
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({
      error: { code: "DEMO_TUTOR_LIMIT", message: "Você usou as 15 perguntas desta demonstração. O resto da plataforma continua liberado para explorar." },
    });
    reqLocale.current = "en";
    expect(await (await post({ message: "one more?" })).json()).toMatchObject({
      error: { code: "DEMO_TUTOR_LIMIT", message: "You've used the 15 questions in this demo. The rest of the platform is still open to explore." },
    });
  });

  it("below the cap the guest still gets an answer; regular students are not capped", async () => {
    const { startTutorTurn } = await import("@/server/ai/tutor");
    await seedQuestions(GUEST_TUTOR_QUESTION_CAP - 1);
    const events = await collect(
      startTutorTurn({ session: await sessionOf("guest"), courseId, message: "O que é a janela de contexto?", models: { tutor: answeredModel() } }),
    );
    expect(finalOf(events)?.message.refused).toBe(false);
    // That was question #15: the next one is refused.
    await expect(
      startTutorTurn({ session: await sessionOf("guest"), courseId, message: "e agora?", models: { tutor: answeredModel() } }),
    ).rejects.toMatchObject({ status: 429, code: "DEMO_TUTOR_LIMIT" });

    // A non-guest with more than 15 questions is unaffected by the cap.
    await db.insert(tutorMessages).values(
      Array.from({ length: GUEST_TUTOR_QUESTION_CAP + 1 }, (_, i) => ({
        userId: studentId,
        courseId,
        role: "user" as const,
        content: `q ${i}`,
        createdAt: new Date(Date.now() - (20 - i) * 1000),
      })),
    );
    await redis.unlink(`tutor:rl:${studentId}`);
    const ok = await collect(
      startTutorTurn({ session: await sessionOf("student"), courseId, message: "mais uma", models: { tutor: answeredModel() } }),
    );
    expect(finalOf(ok)?.message.refused).toBe(false);
  });
});
