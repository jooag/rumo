import "server-only";
import { createHash } from "node:crypto";
import { APICallError, Output, RetryError, streamText, type LanguageModel, type ModelMessage } from "ai";
import { and, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { translate, type TVars } from "@/i18n/translate";
import type { AuthSession } from "@/server/auth/guards";
import { TUTOR_ANSWER_PREFIX } from "@/server/cache/keys";
import { incrementDailyCounter, rateLimit } from "@/server/cache/rate-limit";
import { redis } from "@/server/cache/redis";
import { db } from "@/server/db";
import { courses, enrollments, lessons, tutorMessages } from "@/server/db/schema";
import { env } from "@/server/env";
import { canAccessCourse } from "@/server/services/access";
import { chooseTier, contentVersion, loadScopeLessons, renderLessons, type ScopeLesson, type Tier } from "./context";
import { decideAnswer, normalizeQuestion, type GroundedAnswer, type ModelAnswer } from "./grounding";
import { ANSWER_FIELD_DESCRIPTIONS as D, BUSY_MESSAGE, buildAnswerSystemPrompt, refusalMessage } from "./prompts";
import { isAiConfigured, lowThinking, MODEL_MAX_RETRIES, tutorModel } from "./provider";
import { routeQuestion } from "./router";
import {
  TUTOR_MAX_MESSAGE_CHARS,
  type TutorCitation,
  type TutorMessage,
  type TutorStreamEvent,
} from "./tutor-types";

/**
 * Tutor pipeline (SPEC M4):
 *
 *   input checks → scope (one course, or every enrolled course) + access
 *   → per-user limit → answer cache (first turn)
 *   → global RPM + daily cap → [router call if routed tier] → streamed answer
 *   → grounding check / refusal policy → persist both messages → cache
 *
 * HTTP-agnostic: route handlers turn TutorError into JSON errors and the
 * event iterator into an NDJSON stream.
 */

// ─── Limits ─────────────────────────────────────────────────────────────────

export const USER_LIMIT = { limit: 20, windowSeconds: 3600 } as const;
/**
 * Demo guests (user.is_guest, POST /api/v1/demo/guest) share the free Gemini
 * quota with everyone: at most this many questions in total (all threads, all
 * time — guests are deleted 24h after creation anyway).
 */
export const GUEST_TUTOR_QUESTION_CAP = 15;
/** SPEC M4: "last 6 turns of tutor_messages are sent as conversation" (a turn = user + assistant). */
export const HISTORY_TURNS = 6;
/** Messages in 6 turns (each turn is a user message + its assistant reply). */
const HISTORY_MESSAGE_LIMIT = HISTORY_TURNS * 2;
export const ANSWER_CACHE_TTL = 24 * 3600;
/** Refusals are cached for less time: a flaky "not found" should not stick for a day. */
export const REFUSAL_CACHE_TTL = 3600;
const GLOBAL_RPM_KEY = "tutor:rpm:global";
const DAILY_PREFIX = "tutor:day";
/** If the global limiter frees a slot within this many seconds, wait instead of failing. */
const MAX_QUEUE_WAIT_SECONDS = 5;

/**
 * `message` is the pt-BR source text (gettext key, may contain {placeholders}
 * filled from `vars`); `.message` is the Portuguese text, and
 * `localizedMessage(locale)` the text in the student's language (English from
 * src/i18n/catalog/en-tutor.ts).
 */
export class TutorError extends Error {
  readonly source: string;
  constructor(
    readonly status: 400 | 403 | 404 | 429 | 502 | 503,
    readonly code: string,
    message: string,
    readonly retryAfterSeconds?: number,
    readonly vars?: TVars,
  ) {
    super(translate("pt", message, vars));
    this.source = message;
    this.name = "TutorError";
  }

  localizedMessage(locale: Locale): string {
    return translate(locale, this.source, this.vars);
  }
}

// ─── Answer schema ──────────────────────────────────────────────────────────

/** Field order matters: status first (so a refusal never streams text), answer next, citations last. */
export const answerSchema = z.object({
  status: z.enum(["answered", "not_found"]).describe(D.status),
  answer: z.string().describe(D.answer),
  citations: z
    .array(z.object({ lesson_id: z.string().describe(D.lesson_id), quote: z.string().describe(D.quote) }))
    .describe(D.citations),
});

// ─── Error mapping ──────────────────────────────────────────────────────────

function isQuotaError(err: unknown): boolean {
  if (RetryError.isInstance(err)) return isQuotaError(err.lastError);
  if (APICallError.isInstance(err)) return err.statusCode === 429;
  const status = (err as { statusCode?: number; status?: number } | null)?.statusCode ?? (err as { status?: number } | null)?.status;
  return status === 429;
}

export function mapModelError(err: unknown): TutorError {
  if (err instanceof TutorError) return err;
  // The student closed the panel/page or pressed "Parar": not a failure, nothing to log.
  if (["AbortError", "ResponseAborted"].includes((err as Error)?.name)) {
    return new TutorError(502, "ABORTED", "Resposta interrompida.");
  }
  if (isQuotaError(err)) return new TutorError(429, "MODEL_BUSY", BUSY_MESSAGE, 30);
  if (/credits are depleted|billing|API key not valid|PERMISSION_DENIED/i.test((err as Error)?.message ?? "")) {
    console.error("[tutor] model provider refused the API key (billing/permission)");
    return unavailable();
  }
  console.error("[tutor] model call failed:", (err as Error)?.name, (err as Error)?.message);
  return new TutorError(502, "TUTOR_ERROR", "Não consegui responder agora. Tente novamente em instantes.");
}

// ─── Quota guards (Redis, fail closed) ──────────────────────────────────────

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Reserves one Gemini request: global per-minute limiter (short queue) + daily budget. */
export async function reserveModelCall(): Promise<void> {
  let rpm = await rateLimit({ key: GLOBAL_RPM_KEY, limit: env.TUTOR_GLOBAL_RPM, windowSeconds: 60, failMode: "closed" });
  if (!rpm.allowed && !rpm.degraded && rpm.retryAfterSeconds <= MAX_QUEUE_WAIT_SECONDS) {
    await sleep(rpm.retryAfterSeconds * 1000);
    rpm = await rateLimit({ key: GLOBAL_RPM_KEY, limit: env.TUTOR_GLOBAL_RPM, windowSeconds: 60, failMode: "closed" });
  }
  if (rpm.degraded) throw unavailable();
  if (!rpm.allowed) throw new TutorError(429, "TUTOR_BUSY", BUSY_MESSAGE, rpm.retryAfterSeconds);

  const day = await incrementDailyCounter(DAILY_PREFIX, env.TUTOR_DAILY_CAP);
  if (day.degraded) throw unavailable();
  if (!day.allowed) {
    throw new TutorError(
      429,
      "DAILY_CAP_REACHED",
      "O tutor atingiu o limite de perguntas de hoje. Volte amanhã — o conteúdo das aulas continua disponível.",
      secondsUntilQuotaReset(),
    );
  }
}

function unavailable() {
  return new TutorError(503, "TUTOR_UNAVAILABLE", "O tutor está indisponível no momento. Tente novamente mais tarde.", 60);
}

/** Gemini daily quotas reset at midnight Pacific; rough seconds until then (for Retry-After). */
function secondsUntilQuotaReset(now = new Date()): number {
  const la = new Date(now.toLocaleString("en-US", { timeZone: "America/Los_Angeles" }));
  const next = new Date(la);
  next.setHours(24, 0, 0, 0);
  return Math.max(60, Math.round((next.getTime() - la.getTime()) / 1000));
}

// ─── Core: one grounded answer (no limits, no persistence) ──────────────────

export type GroundedRun = {
  tier: Tier;
  /** Lessons the router picked (routed tier only). */
  routedIds: string[] | null;
  /** Lessons actually put in the answer prompt. */
  sentLessonIds: string[];
  model: ModelAnswer | null;
  grounded: GroundedAnswer;
  answerCallSkipped: boolean;
  usage: { inputTokens: number; outputTokens: number };
};

export type GroundedRunOptions = {
  /** Course tutor: the course title. Global tutor: null (prompt names "every enrolled course"). */
  courseTitle: string | null;
  scope: readonly ScopeLesson[];
  /** Answer language (UI locale). Default "pt". `scope` must hold the lesson text in this locale. */
  locale?: Locale;
  question: string;
  history?: ModelMessage[];
  forceTier?: Tier;
  models?: { tutor?: LanguageModel; router?: LanguageModel };
  /** Called right before each model request (quota reservation, throttling). May throw. */
  beforeModelCall?: (kind: "router" | "answer") => Promise<void>;
  onDelta?: (text: string) => void;
  onReset?: (text: string) => void;
  abortSignal?: AbortSignal;
};

/**
 * Picks the tier, optionally routes, streams the structured answer and applies
 * the refusal policy. Used by the API (via startTutorTurn) and by the eval.
 */
export async function runGroundedAnswer(opts: GroundedRunOptions): Promise<GroundedRun> {
  const { tier } = chooseTier(opts.scope, { force: opts.forceTier });
  const usage = { inputTokens: 0, outputTokens: 0 };
  let selected: readonly ScopeLesson[] = opts.scope;
  let routedIds: string[] | null = null;

  if (tier === "routed") {
    await opts.beforeModelCall?.("router");
    // Follow-ups ("me dá um exemplo disso") only make sense with the earlier questions,
    // so the router sees the student's recent questions (text only, no answers).
    const previousQuestions = (opts.history ?? [])
      .filter((m) => m.role === "user" && typeof m.content === "string")
      .map((m) => m.content as string);
    const routed = await routeQuestion(opts.question, opts.scope, {
      model: opts.models?.router,
      abortSignal: opts.abortSignal,
      previousQuestions,
    });
    usage.inputTokens += routed.inputTokens ?? 0;
    usage.outputTokens += routed.outputTokens ?? 0;
    routedIds = routed.lessonIds;
    const byId = new Map(opts.scope.map((l) => [l.id, l]));
    selected = routed.lessonIds.map((id) => byId.get(id)!);
    console.info(`[tutor] routed ${routed.lessonIds.length} lesson(s): ${routed.lessonIds.join(", ") || "(none)"}`);
    if (selected.length === 0) {
      // SPEC: router found nothing → refusal without an answer call.
      return {
        tier,
        routedIds,
        sentLessonIds: [],
        model: null,
        grounded: decideAnswer(null, new Map()),
        answerCallSkipped: true,
        usage,
      };
    }
  }

  await opts.beforeModelCall?.("answer");
  let streamError: unknown = null;
  const result = streamText({
    model: opts.models?.tutor ?? tutorModel(),
    system: buildAnswerSystemPrompt(opts.courseTitle, renderLessons(selected), opts.locale ?? "pt"),
    messages: [...(opts.history ?? []), { role: "user", content: opts.question }],
    output: Output.object({ name: "tutor_answer", schema: answerSchema }),
    providerOptions: lowThinking,
    maxRetries: MODEL_MAX_RETRIES,
    abortSignal: opts.abortSignal,
    onError({ error }) {
      streamError = error;
    },
  });

  let streamed = "";
  for await (const partial of result.partialOutputStream) {
    if (partial?.status === "not_found") continue; // a refusal never shows model text
    const text = typeof partial?.answer === "string" ? partial.answer : "";
    if (text === streamed) continue;
    if (text.startsWith(streamed)) opts.onDelta?.(text.slice(streamed.length));
    else opts.onReset?.(text);
    streamed = text;
  }

  let output: ModelAnswer;
  try {
    output = (await result.output) as ModelAnswer;
  } catch (err) {
    throw mapModelError(streamError ?? err);
  }
  if (streamError) throw mapModelError(streamError);
  const total = await result.usage; // `totalUsage` is the deprecated alias
  usage.inputTokens += total.inputTokens ?? 0;
  usage.outputTokens += total.outputTokens ?? 0;

  // Same (localized) text that went into the prompt above.
  const grounded = decideAnswer(output, new Map(selected.map((l) => [l.id, l.contentMd])));
  if (grounded.check.dropped.length > 0) {
    console.info(
      `[tutor] dropped ${grounded.check.dropped.length} citation(s): ${grounded.check.dropped.map((d) => d.reason).join(", ")}`,
    );
  }
  return {
    tier,
    routedIds,
    sentLessonIds: selected.map((l) => l.id),
    model: output,
    grounded,
    answerCallSkipped: false,
    usage,
  };
}

// ─── API-facing turn ────────────────────────────────────────────────────────

type CourseRow = { id: string; title: string; slug: string; status: "draft" | "published"; updatedAt: Date };

/** What the student is asking about: one course, or every course they are enrolled in. */
export type TutorScopeInput = { kind: "course"; courseId: string } | { kind: "global" };

/** A scope after access checks: everything the pipeline needs, nothing it must re-derive. */
type ResolvedScope = {
  kind: "course" | "global";
  /** Stored in tutor_messages.course_id (NULL for the global tutor). */
  courseId: string | null;
  /** Course title for the prompt; null for the global tutor. */
  courseTitle: string | null;
  courseIds: string[];
  includeDrafts: boolean;
  /** Identifies the scope + its content version in the answer cache key. */
  cacheScope: string;
  updatedAt: Date;
  /** SPEC M4 scope: the global tutor always uses the routed tier. */
  forceTier?: Tier;
};

/**
 * Global scope: published courses the student is enrolled in (admins: every
 * published course, matching their read access to any course).
 */
async function resolveGlobalScope(session: AuthSession): Promise<ResolvedScope> {
  // Locale does not matter here: the global prompt names no course.
  const rows =
    session.user.role === "admin"
      ? await db
          .select({ id: courses.id, updatedAt: courses.updatedAt })
          .from(courses)
          .where(eq(courses.status, "published"))
      : await db
          .select({ id: courses.id, updatedAt: courses.updatedAt })
          .from(enrollments)
          .innerJoin(courses, eq(courses.id, enrollments.courseId))
          .where(and(eq(enrollments.userId, session.user.id), eq(courses.status, "published")));
  if (rows.length === 0) {
    throw new TutorError(403, "NO_ENROLLMENTS", "Matricule-se em um curso para conversar com o tutor.");
  }
  const ids = rows.map((r) => r.id).sort();
  const updatedAt = new Date(Math.max(...rows.map((r) => r.updatedAt.getTime())));
  return {
    kind: "global",
    courseId: null,
    courseTitle: null,
    courseIds: ids,
    includeDrafts: false,
    cacheScope: `global:${ids.join(",")}`,
    updatedAt,
    forceTier: "routed",
  };
}

export async function resolveTutorScope(
  session: AuthSession,
  input: TutorScopeInput,
  locale: Locale = "pt",
): Promise<ResolvedScope> {
  if (input.kind === "global") return resolveGlobalScope(session);
  const course = await assertTutorAccess(session, input.courseId, locale);
  return {
    kind: "course",
    courseId: course.id,
    courseTitle: course.title,
    courseIds: [course.id],
    includeDrafts: course.status !== "published",
    cacheScope: course.id,
    updatedAt: course.updatedAt,
  };
}

/** 404 for unknown/unpublished courses (admins may use drafts), 403 when not enrolled. */
export async function assertTutorAccess(session: AuthSession, courseId: string, locale: Locale = "pt"): Promise<CourseRow> {
  if (!z.uuid().safeParse(courseId).success) throw new TutorError(404, "NOT_FOUND", "Curso não encontrado.");
  const [course] = await db
    .select({
      id: courses.id,
      title: locale === "en" ? sql<string>`coalesce(${courses.titleEn}, ${courses.title})` : courses.title,
      slug: courses.slug,
      status: courses.status,
      updatedAt: courses.updatedAt,
    })
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1);
  const isAdmin = session.user.role === "admin";
  if (!course || (course.status !== "published" && !isAdmin)) {
    throw new TutorError(404, "NOT_FOUND", "Curso não encontrado.");
  }
  if (!(await canAccessCourse(session, courseId))) {
    throw new TutorError(403, "NOT_ENROLLED", "Inscreva-se no curso para conversar com o tutor.");
  }
  return course;
}

export function validateQuestion(raw: unknown): string {
  const q = typeof raw === "string" ? raw.trim() : "";
  if (q.length === 0) throw new TutorError(400, "EMPTY_MESSAGE", "Escreva uma pergunta.");
  if (q.length > TUTOR_MAX_MESSAGE_CHARS) {
    throw new TutorError(400, "MESSAGE_TOO_LONG", "A pergunta pode ter no máximo {max} caracteres.", undefined, {
      max: TUTOR_MAX_MESSAGE_CHARS,
    });
  }
  return q;
}

type CachedAnswer = { answer: string; refused: boolean; citations: TutorCitation[] };

/** Locale is part of the key: the same question gets an English answer on /en and a Portuguese one on /pt. */
export function answerCacheKey(
  scopeKey: string,
  scopeUpdatedAt: Date,
  version: string,
  question: string,
  locale: Locale = "pt",
): string {
  const h = createHash("sha256")
    .update(`${scopeKey}\n${scopeUpdatedAt.toISOString()}\n${version}\n${locale}\n${normalizeQuestion(question)}`)
    .digest("hex");
  return `${TUTOR_ANSWER_PREFIX}${h}`;
}

async function cacheGet(key: string): Promise<CachedAnswer | null> {
  try {
    const hit = await redis.get(key);
    return hit ? (JSON.parse(hit) as CachedAnswer) : null;
  } catch (err) {
    console.warn("[tutor] answer cache read failed:", (err as Error)?.message);
    return null;
  }
}

async function cacheSet(key: string, value: CachedAnswer): Promise<void> {
  try {
    await redis.set(key, JSON.stringify(value), "EX", value.refused ? REFUSAL_CACHE_TTL : ANSWER_CACHE_TTL);
  } catch (err) {
    console.warn("[tutor] answer cache write failed:", (err as Error)?.message);
  }
}

/** Conversation filter: one course, or the global tutor's own thread (course_id IS NULL). */
function threadFilter(userId: string, courseId: string | null) {
  return and(
    eq(tutorMessages.userId, userId),
    courseId ? eq(tutorMessages.courseId, courseId) : isNull(tutorMessages.courseId),
  );
}

async function loadHistory(userId: string, courseId: string | null): Promise<ModelMessage[]> {
  const rows = await db
    .select({ role: tutorMessages.role, content: tutorMessages.content })
    .from(tutorMessages)
    .where(threadFilter(userId, courseId))
    .orderBy(desc(tutorMessages.createdAt))
    .limit(HISTORY_MESSAGE_LIMIT);
  return rows.reverse().map((r) => ({ role: r.role, content: r.content }));
}

function toCitations(raw: { lesson_id: string; quote: string }[], scope: readonly ScopeLesson[]): TutorCitation[] {
  const byId = new Map(scope.map((l) => [l.id, l]));
  return raw.flatMap((c) => {
    const l = byId.get(c.lesson_id);
    return l
      ? [{ lessonId: l.id, lessonTitle: l.title, courseSlug: l.courseSlug, courseTitle: l.courseTitle, quote: c.quote }]
      : [];
  });
}

async function persistTurn(args: {
  userId: string;
  /** NULL for the global tutor. */
  courseId: string | null;
  question: string;
  askedAt: Date;
  answer: CachedAnswer;
  usage: { inputTokens: number; outputTokens: number } | null;
}): Promise<{ user: TutorMessage; message: TutorMessage }> {
  const answeredAt = new Date(Math.max(Date.now(), args.askedAt.getTime() + 1));
  const [u, a] = await db
    .insert(tutorMessages)
    .values([
      { userId: args.userId, courseId: args.courseId, role: "user", content: args.question, createdAt: args.askedAt },
      {
        userId: args.userId,
        courseId: args.courseId,
        role: "assistant",
        content: args.answer.answer,
        citedLessonIds: args.answer.citations.map((c) => c.lessonId),
        refused: args.answer.refused,
        inputTokens: args.usage?.inputTokens ?? null,
        outputTokens: args.usage?.outputTokens ?? null,
        createdAt: answeredAt,
      },
    ])
    .returning({ id: tutorMessages.id, role: tutorMessages.role });
  return {
    user: { id: u.id, role: "user", content: args.question, refused: false, citations: [], createdAt: args.askedAt.toISOString() },
    message: {
      id: a.id,
      role: "assistant",
      content: args.answer.answer,
      refused: args.answer.refused,
      citations: args.answer.citations,
      createdAt: answeredAt.toISOString(),
    },
  };
}

export type StartTurnOptions = {
  session: AuthSession;
  /** Course tutor (kept for existing callers); ignored when `scope` is given. */
  courseId?: string;
  /** One course or the global tutor. Defaults to `{ kind: "course", courseId }`. */
  scope?: TutorScopeInput;
  message: unknown;
  models?: GroundedRunOptions["models"];
  /** Test/eval hook: force the routed tier on a scope that would fit in full context. */
  forceTier?: Tier;
  abortSignal?: AbortSignal;
  /** Student's UI language: lesson text, answer language, refusal, cache key. Default "pt". */
  locale?: Locale;
};

/** Guests: 429 DEMO_TUTOR_LIMIT once they asked GUEST_TUTOR_QUESTION_CAP questions (any thread). */
async function assertGuestQuota(session: AuthSession): Promise<void> {
  if (!(session.user as { isGuest?: boolean }).isGuest) return;
  const [row] = await db
    .select({ n: count() })
    .from(tutorMessages)
    .where(and(eq(tutorMessages.userId, session.user.id), eq(tutorMessages.role, "user")));
  if ((row?.n ?? 0) >= GUEST_TUTOR_QUESTION_CAP) {
    throw new TutorError(429, "DEMO_TUTOR_LIMIT", "Você usou as {n} perguntas desta demonstração. O resto da plataforma continua liberado para explorar.", undefined, { n: GUEST_TUTOR_QUESTION_CAP });
  }
}

/**
 * Runs every check that can fail with a proper HTTP status (throws TutorError),
 * then returns the event stream of the answer. Errors after this point arrive
 * as an `error` event.
 */
export async function startTutorTurn(opts: StartTurnOptions): Promise<AsyncIterable<TutorStreamEvent>> {
  const question = validateQuestion(opts.message);
  const { session } = opts;
  const locale: Locale = opts.locale ?? "pt";
  const scopeInput: TutorScopeInput = opts.scope ?? { kind: "course", courseId: opts.courseId ?? "" };
  const target = await resolveTutorScope(session, scopeInput, locale);
  const userId = session.user.id;
  await assertGuestQuota(session);

  const rl = await rateLimit({ key: `tutor:rl:${userId}`, ...USER_LIMIT, failMode: "closed" });
  if (rl.degraded) throw unavailable();
  if (!rl.allowed) {
    const minutes = Math.max(1, Math.ceil(rl.retryAfterSeconds / 60));
    throw new TutorError(
      429,
      "RATE_LIMITED",
      "Você atingiu o limite de {limit} perguntas por hora. Tente de novo em {minutes} min.",
      rl.retryAfterSeconds,
      { limit: USER_LIMIT.limit, minutes },
    );
  }

  const askedAt = new Date();
  const [history, scope] = await Promise.all([
    loadHistory(userId, target.courseId),
    loadScopeLessons(target.courseIds, { includeDrafts: target.includeDrafts, locale }),
  ]);

  // Answer cache: first-turn questions only (later turns depend on the conversation).
  const cacheKey =
    history.length === 0
      ? answerCacheKey(target.cacheScope, target.updatedAt, contentVersion(scope), question, locale)
      : null;
  const cached = cacheKey ? await cacheGet(cacheKey) : null;

  if (cached || scope.length === 0) {
    const answer: CachedAnswer = cached ?? {
      answer: refusalMessage(target.kind === "global", locale),
      refused: true,
      citations: [],
    };
    return (async function* () {
      yield { type: "start", cached: Boolean(cached) } as const;
      try {
        const saved = await persistTurn({ userId, courseId: target.courseId, question, askedAt, answer, usage: null });
        yield { type: "final", ...saved } as const;
      } catch (err) {
        console.error("[tutor] persist failed:", (err as Error)?.message);
        yield {
          type: "error",
          code: "TUTOR_ERROR",
          message: translate(locale, "Não consegui salvar a conversa. Tente novamente."),
        } as const;
      }
    })();
  }

  if (!isAiConfigured()) throw unavailable();
  // Reserve the first model call now so quota problems become a real 429/503.
  await reserveModelCall();

  return streamTurn({
    question,
    target,
    scope,
    history,
    userId,
    askedAt,
    cacheKey,
    forceTier: opts.forceTier ?? target.forceTier,
    models: opts.models,
    abortSignal: opts.abortSignal,
    locale,
  });
}

async function* streamTurn(args: {
  question: string;
  target: ResolvedScope;
  scope: ScopeLesson[];
  history: ModelMessage[];
  userId: string;
  askedAt: Date;
  cacheKey: string | null;
  forceTier?: Tier;
  models?: GroundedRunOptions["models"];
  abortSignal?: AbortSignal;
  locale: Locale;
}): AsyncGenerator<TutorStreamEvent> {
  yield { type: "start", cached: false };

  // Bridge callbacks (deltas) into this generator.
  const queue: TutorStreamEvent[] = [];
  let wake: (() => void) | null = null;
  const push = (e: TutorStreamEvent) => {
    queue.push(e);
    wake?.();
  };

  let firstCall = true;
  let done = false;
  let outcome: { run?: GroundedRun; error?: TutorError } = {};
  const work = runGroundedAnswer({
    courseTitle: args.target.courseTitle,
    scope: args.scope,
    locale: args.locale,
    question: args.question,
    history: args.history,
    forceTier: args.forceTier,
    models: args.models,
    abortSignal: args.abortSignal,
    beforeModelCall: async () => {
      if (firstCall) {
        firstCall = false; // already reserved in startTutorTurn
        return;
      }
      await reserveModelCall();
    },
    onDelta: (text) => push({ type: "delta", text }),
    onReset: (text) => push({ type: "reset", text }),
  })
    .then((run) => (outcome = { run }))
    .catch((err) => (outcome = { error: mapModelError(err) }))
    .finally(() => {
      done = true;
      wake?.();
    });

  while (!done || queue.length > 0) {
    if (queue.length === 0) {
      await new Promise<void>((r) => (wake = r));
      wake = null;
      continue;
    }
    yield queue.shift()!;
  }
  await work;

  if (outcome.error || !outcome.run) {
    const e = outcome.error ?? mapModelError(new Error("no result"));
    yield { type: "error", code: e.code, message: e.localizedMessage(args.locale) };
    return;
  }

  const { grounded, usage } = outcome.run;
  const answer: CachedAnswer = {
    // Grounding writes the course refusal; the global tutor words it for "your courses".
    answer: grounded.refused ? refusalMessage(args.target.kind === "global", args.locale) : grounded.answer,
    refused: grounded.refused,
    citations: toCitations(grounded.citations, args.scope),
  };
  try {
    const saved = await persistTurn({
      userId: args.userId,
      courseId: args.target.courseId,
      question: args.question,
      askedAt: args.askedAt,
      answer,
      usage,
    });
    if (args.cacheKey) await cacheSet(args.cacheKey, answer);
    yield { type: "final", ...saved };
  } catch (err) {
    console.error("[tutor] persist failed:", (err as Error)?.message);
    // Still show the answer; it just won't be in the history.
    const now = new Date().toISOString();
    yield {
      type: "final",
      user: { id: `local-${now}`, role: "user", content: args.question, refused: false, citations: [], createdAt: args.askedAt.toISOString() },
      message: { id: `local-a-${now}`, role: "assistant", content: answer.answer, refused: answer.refused, citations: answer.citations, createdAt: now },
    };
  }
}

// ─── History ────────────────────────────────────────────────────────────────

export const HISTORY_PAGE = 50;

/**
 * The thread is shared across languages (messages are shown as stored);
 * citation chips use the lesson/course titles in `locale`.
 */
export async function listTutorHistory(
  session: AuthSession,
  input: TutorScopeInput | string,
  locale: Locale = "pt",
): Promise<TutorMessage[]> {
  const scopeInput: TutorScopeInput = typeof input === "string" ? { kind: "course", courseId: input } : input;
  const target = await resolveTutorScope(session, scopeInput, locale);
  const rows = await db
    .select()
    .from(tutorMessages)
    .where(threadFilter(session.user.id, target.courseId))
    .orderBy(desc(tutorMessages.createdAt))
    .limit(HISTORY_PAGE);
  rows.reverse();

  const ids = [...new Set(rows.flatMap((r) => r.citedLessonIds))];
  const cited = ids.length
    ? await db
        .select({
          id: lessons.id,
          title: locale === "en" ? sql<string>`coalesce(${lessons.titleEn}, ${lessons.title})` : lessons.title,
          slug: courses.slug,
          courseTitle: locale === "en" ? sql<string>`coalesce(${courses.titleEn}, ${courses.title})` : courses.title,
        })
        .from(lessons)
        .innerJoin(courses, eq(courses.id, lessons.courseId))
        .where(inArray(lessons.id, ids))
    : [];
  const byId = new Map(cited.map((c) => [c.id, c]));

  return rows.map((r) => ({
    id: r.id,
    role: r.role,
    content: r.content,
    refused: r.refused,
    createdAt: r.createdAt.toISOString(),
    citations: r.citedLessonIds.flatMap((id) => {
      const c = byId.get(id);
      return c ? [{ lessonId: c.id, lessonTitle: c.title, courseSlug: c.slug, courseTitle: c.courseTitle }] : [];
    }),
  }));
}
