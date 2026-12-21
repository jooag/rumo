import "server-only";
import { and, asc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db";
import {
  courseLevel,
  courses,
  enrollments,
  lessonProgress,
  lessons,
  modules,
  tracks,
  type CourseLevel,
  type LessonType,
  type ProgressStatus,
} from "@/server/db/schema";
import type { Locale } from "@/i18n/config";
import { contentLocale, localized, pick } from "@/server/i18n/content";

/**
 * Student-facing catalog: tracks, published courses, syllabus and the
 * current user's progress on each. Drafts are never returned to students;
 * admins may preview a draft course page (getCourseDetail with includeDrafts).
 */

/** Domain error with an HTTP-ish status; route handlers map it to `{ error }`. */
export class StudentError extends Error {
  constructor(
    readonly status: 400 | 403 | 404 | 409,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "StudentError";
  }
}

// ─── Input schemas ──────────────────────────────────────────────────────────
export const courseFiltersSchema = z.object({
  q: z
    .string()
    .trim()
    .max(100, "Busca muito longa.")
    .optional()
    .transform((v) => (v ? v : undefined)),
  track: z.enum(["flow", "focus", "mastery"]).optional().catch(undefined),
  level: z.enum(courseLevel.enumValues).optional().catch(undefined),
});
export type CourseFilters = z.infer<typeof courseFiltersSchema>;

export const slugSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9-]+$/, "Slug inválido.");
export const uuidSchema = z.uuid("Identificador inválido.");

// ─── Shared shapes ──────────────────────────────────────────────────────────
export type CourseProgress = {
  enrolled: boolean;
  enrolledAt: Date | null;
  completedAt: Date | null;
  lessonsCompleted: number;
  /** 0–100, rounded. */
  percent: number;
};

export type CourseCard = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  level: CourseLevel;
  coverUrl: string | null;
  positionInTrack: number;
  track: { slug: string; name: string };
  lessonCount: number;
  durationMin: number;
  progress: CourseProgress;
};

export type TrackSummary = {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  position: number;
  courses: CourseCard[];
  /** Lesson-weighted progress across the track's published courses, 0–100. */
  percent: number;
  coursesCompleted: number;
};

type LessonStats = { lessonCount: number; durationMin: number };

function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, "\\$&");
}

async function lessonStatsFor(courseIds: string[]): Promise<Map<string, LessonStats>> {
  const map = new Map<string, LessonStats>();
  if (courseIds.length === 0) return map;
  const rows = await db
    .select({
      courseId: lessons.courseId,
      lessonCount: sql<number>`count(*)::int`,
      durationMin: sql<number>`coalesce(sum(${lessons.durationMin}), 0)::int`,
    })
    .from(lessons)
    .where(inArray(lessons.courseId, courseIds))
    .groupBy(lessons.courseId);
  for (const r of rows) map.set(r.courseId, { lessonCount: r.lessonCount, durationMin: r.durationMin });
  return map;
}

/** Per-course enrollment + completed-lesson counts for one user. */
export async function userCourseProgress(
  userId: string,
  courseIds: string[],
): Promise<Map<string, Omit<CourseProgress, "percent">>> {
  const map = new Map<string, Omit<CourseProgress, "percent">>();
  if (courseIds.length === 0) return map;
  const [enrolls, done] = await Promise.all([
    db
      .select({
        courseId: enrollments.courseId,
        enrolledAt: enrollments.enrolledAt,
        completedAt: enrollments.completedAt,
      })
      .from(enrollments)
      .where(and(eq(enrollments.userId, userId), inArray(enrollments.courseId, courseIds))),
    db
      .select({ courseId: lessonProgress.courseId, n: sql<number>`count(*)::int` })
      .from(lessonProgress)
      .where(
        and(
          eq(lessonProgress.userId, userId),
          eq(lessonProgress.status, "completed"),
          inArray(lessonProgress.courseId, courseIds),
        ),
      )
      .groupBy(lessonProgress.courseId),
  ]);
  const doneBy = new Map(done.map((d) => [d.courseId, d.n]));
  for (const e of enrolls) {
    map.set(e.courseId, {
      enrolled: true,
      enrolledAt: e.enrolledAt,
      completedAt: e.completedAt,
      lessonsCompleted: doneBy.get(e.courseId) ?? 0,
    });
  }
  return map;
}

export function percentOf(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((done / total) * 100));
}

const NOT_ENROLLED: Omit<CourseProgress, "percent"> = {
  enrolled: false,
  enrolledAt: null,
  completedAt: null,
  lessonsCompleted: 0,
};

/** Loads published course rows (with track) and decorates them with stats + user progress. */
async function loadCourseCards(userId: string, where: SQL | undefined, locale?: Locale): Promise<CourseCard[]> {
  const loc = locale ?? (await contentLocale());
  const rows = await db
    .select({
      id: courses.id,
      slug: courses.slug,
      title: localized<string>(loc, courses.title, courses.titleEn),
      summary: localized<string>(loc, courses.summary, courses.summaryEn),
      level: courses.level,
      coverUrl: courses.coverUrl,
      positionInTrack: courses.positionInTrack,
      trackSlug: tracks.slug,
      trackName: tracks.name,
    })
    .from(courses)
    .innerJoin(tracks, eq(tracks.id, courses.trackId))
    .where(and(eq(courses.status, "published"), where))
    .orderBy(asc(tracks.position), asc(courses.positionInTrack), asc(courses.title));

  const ids = rows.map((r) => r.id);
  const [stats, progress] = await Promise.all([lessonStatsFor(ids), userCourseProgress(userId, ids)]);

  return rows.map((r) => {
    const s = stats.get(r.id) ?? { lessonCount: 0, durationMin: 0 };
    const p = progress.get(r.id) ?? NOT_ENROLLED;
    return {
      id: r.id,
      slug: r.slug,
      title: r.title,
      summary: r.summary,
      level: r.level,
      coverUrl: r.coverUrl,
      positionInTrack: r.positionInTrack,
      track: { slug: r.trackSlug, name: r.trackName },
      lessonCount: s.lessonCount,
      durationMin: s.durationMin,
      progress: { ...p, percent: percentOf(p.lessonsCompleted, s.lessonCount) },
    };
  });
}

// ─── Tracks ─────────────────────────────────────────────────────────────────
function summarizeTrack(t: typeof tracks.$inferSelect, cards: CourseCard[], locale: Locale): TrackSummary {
  const total = cards.reduce((a, c) => a + c.lessonCount, 0);
  const done = cards.reduce((a, c) => a + Math.min(c.progress.lessonsCompleted, c.lessonCount), 0);
  return {
    id: t.id,
    slug: t.slug,
    name: t.name,
    tagline: pick(locale, t.tagline, t.taglineEn),
    description: pick(locale, t.description, t.descriptionEn),
    position: t.position,
    courses: cards,
    percent: percentOf(done, total),
    coursesCompleted: cards.filter((c) => c.progress.completedAt).length,
  };
}

/** All tracks, ordered, each with its ordered published courses and the user's progress. */
export async function listTracks(userId: string, locale?: Locale): Promise<TrackSummary[]> {
  const loc = locale ?? (await contentLocale());
  const [trackRows, cards] = await Promise.all([
    db.select().from(tracks).orderBy(asc(tracks.position)),
    loadCourseCards(userId, undefined, loc),
  ]);
  return trackRows.map((t) => summarizeTrack(t, cards.filter((c) => c.track.slug === t.slug), loc));
}

export async function getTrackBySlug(userId: string, slug: string, locale?: Locale): Promise<TrackSummary | null> {
  const loc = locale ?? (await contentLocale());
  const [t] = await db.select().from(tracks).where(eq(tracks.slug, slug)).limit(1);
  if (!t) return null;
  const cards = await loadCourseCards(userId, eq(courses.trackId, t.id), loc);
  return summarizeTrack(t, cards, loc);
}

// ─── Courses ────────────────────────────────────────────────────────────────
/**
 * Published courses matching the filters (q matches title or summary in
 * either language, case-insensitive).
 */
export async function listCourses(userId: string, filters: CourseFilters, locale?: Locale): Promise<CourseCard[]> {
  const conds: SQL[] = [];
  if (filters.q) {
    const pattern = `%${escapeLike(filters.q)}%`;
    conds.push(
      or(
        ilike(courses.title, pattern),
        ilike(courses.summary, pattern),
        ilike(courses.titleEn, pattern),
        ilike(courses.summaryEn, pattern),
      )!,
    );
  }
  if (filters.track) conds.push(eq(tracks.slug, filters.track));
  if (filters.level) conds.push(eq(courses.level, filters.level));
  return loadCourseCards(userId, conds.length ? and(...conds) : undefined, locale);
}

export type SyllabusLesson = {
  id: string;
  title: string;
  type: LessonType;
  durationMin: number;
  position: number;
  aiSummary: string | null;
  /** Index in the flattened course order (0-based). */
  index: number;
  status: ProgressStatus | null;
};

export type SyllabusModule = {
  id: string;
  title: string;
  position: number;
  lessons: SyllabusLesson[];
};

export type CourseDetail = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  descriptionMd: string;
  level: CourseLevel;
  coverUrl: string | null;
  status: "draft" | "published";
  starterQuestions: string[];
  positionInTrack: number;
  track: { slug: string; name: string; tagline: string };
  lessonCount: number;
  durationMin: number;
  modules: SyllabusModule[];
  progress: CourseProgress;
  /** Where "Continuar" should go: last seen unfinished lesson, else first not completed, else first. */
  resumeLessonId: string | null;
};

/** Modules → lessons for a course with the user's per-lesson status. */
export async function loadSyllabus(userId: string, courseId: string, locale?: Locale) {
  const loc = locale ?? (await contentLocale());
  const [mods, ls, prog] = await Promise.all([
    db
      .select({
        id: modules.id,
        title: localized<string>(loc, modules.title, modules.titleEn),
        position: modules.position,
      })
      .from(modules)
      .where(eq(modules.courseId, courseId))
      .orderBy(asc(modules.position)),
    db
      .select({
        id: lessons.id,
        moduleId: lessons.moduleId,
        title: localized<string>(loc, lessons.title, lessons.titleEn),
        type: lessons.type,
        durationMin: lessons.durationMin,
        position: lessons.position,
        aiSummary: localized<string | null>(loc, lessons.aiSummary, lessons.aiSummaryEn),
      })
      .from(lessons)
      .where(eq(lessons.courseId, courseId))
      .orderBy(asc(lessons.position)),
    db
      .select({
        lessonId: lessonProgress.lessonId,
        status: lessonProgress.status,
        lastSeenAt: lessonProgress.lastSeenAt,
      })
      .from(lessonProgress)
      .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.courseId, courseId))),
  ]);

  const statusBy = new Map(prog.map((p) => [p.lessonId, p]));
  let index = 0;
  const syllabus: SyllabusModule[] = mods.map((m) => ({
    id: m.id,
    title: m.title,
    position: m.position,
    lessons: ls
      .filter((l) => l.moduleId === m.id)
      .map((l) => ({
        id: l.id,
        title: l.title,
        type: l.type,
        durationMin: l.durationMin,
        position: l.position,
        aiSummary: l.aiSummary,
        index: index++,
        status: statusBy.get(l.id)?.status ?? null,
      })),
  }));
  const flat = syllabus.flatMap((m) => m.lessons);

  // Resume target: most recently seen lesson that isn't completed; else first not completed; else first.
  const lastSeenOpen = prog
    .filter((p) => p.status !== "completed")
    .sort((a, b) => b.lastSeenAt.getTime() - a.lastSeenAt.getTime())[0];
  const resumeLessonId =
    (lastSeenOpen && flat.some((l) => l.id === lastSeenOpen.lessonId) ? lastSeenOpen.lessonId : null) ??
    flat.find((l) => l.status !== "completed")?.id ??
    flat[0]?.id ??
    null;

  return { modules: syllabus, flat, resumeLessonId };
}

/**
 * Course page data. Students only see published courses; `includeDrafts`
 * (admins) allows previewing drafts.
 */
export async function getCourseDetail(
  userId: string,
  slug: string,
  opts: { includeDrafts?: boolean; locale?: Locale } = {},
): Promise<CourseDetail | null> {
  const loc = opts.locale ?? (await contentLocale());
  const [row] = await db
    .select({
      course: courses,
      trackSlug: tracks.slug,
      trackName: tracks.name,
      trackTagline: tracks.tagline,
      trackTaglineEn: tracks.taglineEn,
    })
    .from(courses)
    .innerJoin(tracks, eq(tracks.id, courses.trackId))
    .where(and(eq(courses.slug, slug), opts.includeDrafts ? undefined : eq(courses.status, "published")))
    .limit(1);
  if (!row) return null;
  const c = row.course;

  const [{ modules: syllabus, flat, resumeLessonId }, progressMap] = await Promise.all([
    loadSyllabus(userId, c.id, loc),
    userCourseProgress(userId, [c.id]),
  ]);
  const p = progressMap.get(c.id) ?? NOT_ENROLLED;
  const completed = flat.filter((l) => l.status === "completed").length;

  return {
    id: c.id,
    slug: c.slug,
    title: pick(loc, c.title, c.titleEn),
    summary: pick(loc, c.summary, c.summaryEn),
    descriptionMd: pick(loc, c.descriptionMd, c.descriptionMdEn),
    level: c.level,
    coverUrl: c.coverUrl,
    status: c.status,
    starterQuestions: pick(loc, c.starterQuestions, c.starterQuestionsEn?.length ? c.starterQuestionsEn : null),
    positionInTrack: c.positionInTrack,
    track: { slug: row.trackSlug, name: row.trackName, tagline: pick(loc, row.trackTagline, row.trackTaglineEn) },
    lessonCount: flat.length,
    durationMin: flat.reduce((a, l) => a + l.durationMin, 0),
    modules: syllabus,
    progress: { ...p, lessonsCompleted: completed, percent: percentOf(completed, flat.length) },
    resumeLessonId,
  };
}

/** Published courses the user is enrolled in (catalog order). */
export async function listEnrolledCourses(userId: string, locale?: Locale): Promise<CourseCard[]> {
  return loadCourseCards(
    userId,
    sql`exists (select 1 from ${enrollments} e where e.course_id = ${courses.id} and e.user_id = ${userId})`,
    locale,
  );
}

/**
 * Starter questions for the global tutor on /inicio: one question from each of
 * the student's enrolled (published) courses, most recently enrolled first,
 * at most `limit`. Empty when the student has no enrollment.
 */
export async function getGlobalTutorStarters(userId: string, limit = 3, locale?: Locale): Promise<string[]> {
  const loc = locale ?? (await contentLocale());
  const rows = await db
    .select({ questions: courses.starterQuestions, questionsEn: courses.starterQuestionsEn })
    .from(enrollments)
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .where(and(eq(enrollments.userId, userId), eq(courses.status, "published")))
    .orderBy(sql`${enrollments.enrolledAt} desc`);
  return rows
    .flatMap((r) => pick(loc, r.questions, r.questionsEn?.length ? r.questionsEn : null).slice(0, 1))
    .slice(0, limit);
}
