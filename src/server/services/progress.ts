import "server-only";
import { randomInt } from "node:crypto";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/server/db";
import {
  certificates,
  courses,
  enrollments,
  lessonProgress,
  lessons,
  modules,
  tracks,
  user,
  type LessonType,
  type ProgressStatus,
} from "@/server/db/schema";
import type { AuthSession } from "@/server/auth/guards";
import type { Locale } from "@/i18n/config";
import { contentLocale, localized, pick } from "@/server/i18n/content";
import { invalidateDashboard } from "@/server/cache/keys";
import {
  listEnrolledCourses,
  listTracks,
  loadSyllabus,
  percentOf,
  StudentError,
  type CourseCard,
  type SyllabusModule,
} from "./catalog";

/**
 * Enrollment and lesson progress (writes), plus the student's progress
 * summary and certificates. Every write invalidates the dashboard cache.
 */

const isAdmin = (s: AuthSession) => s.user.role === "admin";

async function findEnrollment(userId: string, courseId: string) {
  const [row] = await db
    .select({ id: enrollments.id, completedAt: enrollments.completedAt, enrolledAt: enrollments.enrolledAt })
    .from(enrollments)
    .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)))
    .limit(1);
  return row ?? null;
}

// ─── Enroll ─────────────────────────────────────────────────────────────────
export type EnrollResult = {
  enrollmentId: string;
  courseId: string;
  courseSlug: string;
  enrolledAt: Date;
  /** False when the user was already enrolled (idempotent). */
  created: boolean;
  firstLessonId: string | null;
};

export async function enroll(session: AuthSession, courseId: string): Promise<EnrollResult> {
  const [course] = await db
    .select({ id: courses.id, slug: courses.slug, status: courses.status })
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1);
  if (!course || course.status !== "published") {
    throw new StudentError(404, "NOT_FOUND", "Curso não encontrado.");
  }

  const inserted = await db
    .insert(enrollments)
    .values({ userId: session.user.id, courseId })
    .onConflictDoNothing({ target: [enrollments.userId, enrollments.courseId] })
    .returning({ id: enrollments.id, enrolledAt: enrollments.enrolledAt });

  const row = inserted[0] ?? (await findEnrollment(session.user.id, courseId));
  if (!row) throw new Error("enrollment vanished after upsert");
  if (inserted.length > 0) await invalidateDashboard();

  const [first] = await db
    .select({ id: lessons.id })
    .from(lessons)
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
    .where(eq(lessons.courseId, courseId))
    .orderBy(asc(modules.position), asc(lessons.position))
    .limit(1);

  return {
    enrollmentId: row.id,
    courseId,
    courseSlug: course.slug,
    enrolledAt: row.enrolledAt,
    created: inserted.length > 0,
    firstLessonId: first?.id ?? null,
  };
}

// ─── Lesson access ──────────────────────────────────────────────────────────
async function loadLessonWithCourse(lessonId: string, locale: Locale) {
  const [row] = await db
    .select({
      lesson: lessons,
      moduleTitle: localized<string>(locale, modules.title, modules.titleEn),
      modulePosition: modules.position,
      course: {
        id: courses.id,
        slug: courses.slug,
        title: localized<string>(locale, courses.title, courses.titleEn),
        status: courses.status,
        starterQuestions: courses.starterQuestions,
        starterQuestionsEn: courses.starterQuestionsEn,
      },
      track: { slug: tracks.slug, name: tracks.name },
    })
    .from(lessons)
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
    .innerJoin(courses, eq(courses.id, lessons.courseId))
    .innerJoin(tracks, eq(tracks.id, courses.trackId))
    .where(eq(lessons.id, lessonId))
    .limit(1);
  return row ?? null;
}

/**
 * Resolves the lesson and enforces access: 404 for unknown lessons or draft
 * courses (non-admins), 403 when the student is not enrolled. Admins can read
 * any lesson.
 */
async function authorizeLesson(session: AuthSession, lessonId: string, locale?: Locale) {
  const row = await loadLessonWithCourse(lessonId, locale ?? (await contentLocale()));
  if (!row || (row.course.status !== "published" && !isAdmin(session))) {
    throw new StudentError(404, "NOT_FOUND", "Aula não encontrada.");
  }
  const enrollment = await findEnrollment(session.user.id, row.course.id);
  if (!enrollment && !isAdmin(session)) {
    throw new StudentError(403, "NOT_ENROLLED", "Matricule-se no curso para acessar esta aula.");
  }
  return { row, enrollment };
}

export type LessonNavItem = { id: string; title: string; type: LessonType } | null;

export type LessonView = {
  lesson: {
    id: string;
    title: string;
    type: LessonType;
    contentMd: string;
    videoUrl: string | null;
    durationMin: number;
    aiSummary: string | null;
    status: ProgressStatus | null;
    moduleTitle: string;
    modulePosition: number;
    /** 1-based position in the whole course. */
    number: number;
  };
  course: {
    id: string;
    slug: string;
    title: string;
    status: "draft" | "published";
    starterQuestions: string[];
    lessonCount: number;
    lessonsCompleted: number;
    percent: number;
    completedAt: Date | null;
  };
  track: { slug: string; name: string };
  enrolled: boolean;
  modules: SyllabusModule[];
  prev: LessonNavItem;
  next: LessonNavItem;
};

/**
 * Opening a lesson: authorizes, upserts lesson_progress (started, last_seen_at=now)
 * for enrolled users, and returns the player view with syllabus and prev/next.
 */
export async function openLesson(session: AuthSession, lessonId: string, locale?: Locale): Promise<LessonView> {
  const loc = locale ?? (await contentLocale());
  const { row, enrollment } = await authorizeLesson(session, lessonId, loc);

  if (enrollment) {
    await db
      .insert(lessonProgress)
      .values({
        userId: session.user.id,
        lessonId,
        courseId: row.course.id,
        status: "started",
      })
      .onConflictDoUpdate({
        target: [lessonProgress.userId, lessonProgress.lessonId],
        set: { lastSeenAt: sql`now()` },
      });
    await invalidateDashboard();
  }

  const { modules: syllabus, flat } = await loadSyllabus(session.user.id, row.course.id, loc);
  const idx = flat.findIndex((l) => l.id === lessonId);
  const toNav = (i: number): LessonNavItem =>
    flat[i] ? { id: flat[i].id, title: flat[i].title, type: flat[i].type } : null;
  const completed = flat.filter((l) => l.status === "completed").length;
  const l = row.lesson;

  return {
    lesson: {
      id: l.id,
      title: pick(loc, l.title, l.titleEn),
      type: l.type,
      contentMd: pick(loc, l.contentMd, l.contentMdEn),
      videoUrl: l.videoUrl,
      durationMin: l.durationMin,
      aiSummary: pick(loc, l.aiSummary, l.aiSummaryEn),
      status: flat[idx]?.status ?? null,
      moduleTitle: row.moduleTitle,
      modulePosition: row.modulePosition,
      number: idx + 1,
    },
    course: {
      id: row.course.id,
      slug: row.course.slug,
      title: row.course.title as string,
      status: row.course.status,
      starterQuestions: pick(
        loc,
        row.course.starterQuestions,
        row.course.starterQuestionsEn?.length ? row.course.starterQuestionsEn : null,
      ),
      lessonCount: flat.length,
      lessonsCompleted: completed,
      percent: percentOf(completed, flat.length),
      completedAt: enrollment?.completedAt ?? null,
    },
    track: row.track,
    enrolled: Boolean(enrollment),
    modules: syllabus,
    prev: toNav(idx - 1),
    next: toNav(idx + 1),
  };
}

// ─── Complete lesson ────────────────────────────────────────────────────────
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O/1/I

/** Public verification code, e.g. RUMO-7K3M-Q9XA (~40 bits of entropy from crypto RNG). */
export function generateCertificateCode(): string {
  const part = () => Array.from({ length: 4 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
  return `RUMO-${part()}-${part()}`;
}

export type CompleteResult = {
  lessonId: string;
  courseId: string;
  status: "completed";
  lessonsCompleted: number;
  lessonCount: number;
  percent: number;
  /** True only on the call that completed the course. */
  courseCompleted: boolean;
  completedAt: Date | null;
  certificateCode: string | null;
};

/**
 * Marks a lesson completed (idempotent). When it was the last open lesson,
 * sets enrollments.completed_at and issues a certificate in the same
 * transaction. The enrollment row is locked so concurrent completions of the
 * last two lessons can't both miss the course completion.
 */
export async function completeLesson(session: AuthSession, lessonId: string): Promise<CompleteResult> {
  const { row, enrollment } = await authorizeLesson(session, lessonId);
  if (!enrollment) {
    // Only reachable by admins previewing a course they are not enrolled in.
    throw new StudentError(409, "NOT_ENROLLED", "Matricule-se no curso para registrar progresso.");
  }
  const userId = session.user.id;
  const courseId = row.course.id;

  const result = await db.transaction(async (tx) => {
    const [locked] = await tx
      .select({ id: enrollments.id, completedAt: enrollments.completedAt })
      .from(enrollments)
      .where(eq(enrollments.id, enrollment.id))
      .for("update");

    await tx
      .insert(lessonProgress)
      .values({ userId, lessonId, courseId, status: "completed", completedAt: sql`now()` })
      .onConflictDoUpdate({
        target: [lessonProgress.userId, lessonProgress.lessonId],
        set: {
          status: "completed",
          completedAt: sql`coalesce(${lessonProgress.completedAt}, now())`,
          lastSeenAt: sql`now()`,
        },
      });

    const [counts] = await tx
      .select({
        total: sql<number>`count(*)::int`,
        done: sql<number>`count(${lessonProgress.lessonId})::int`,
      })
      .from(lessons)
      .leftJoin(
        lessonProgress,
        and(
          eq(lessonProgress.lessonId, lessons.id),
          eq(lessonProgress.userId, userId),
          eq(lessonProgress.status, "completed"),
        ),
      )
      .where(eq(lessons.courseId, courseId));

    let courseCompleted = false;
    let completedAt = locked?.completedAt ?? null;
    let certificateCode: string | null = null;

    if (counts.total > 0 && counts.done >= counts.total && !completedAt) {
      const [updated] = await tx
        .update(enrollments)
        .set({ completedAt: sql`now()` })
        .where(and(eq(enrollments.id, enrollment.id), isNull(enrollments.completedAt)))
        .returning({ completedAt: enrollments.completedAt });
      if (updated) {
        courseCompleted = true;
        completedAt = updated.completedAt;
        for (let attempt = 0; attempt < 5 && !certificateCode; attempt++) {
          const [cert] = await tx
            .insert(certificates)
            .values({ enrollmentId: enrollment.id, code: generateCertificateCode() })
            .onConflictDoNothing()
            .returning({ code: certificates.code });
          if (cert) certificateCode = cert.code;
          else {
            // Either the enrollment already has one, or the code collided: check which.
            const [existing] = await tx
              .select({ code: certificates.code })
              .from(certificates)
              .where(eq(certificates.enrollmentId, enrollment.id));
            if (existing) certificateCode = existing.code;
          }
        }
      }
    }

    return { counts, courseCompleted, completedAt, certificateCode };
  });

  await invalidateDashboard();

  return {
    lessonId,
    courseId,
    status: "completed",
    lessonsCompleted: result.counts.done,
    lessonCount: result.counts.total,
    percent: percentOf(result.counts.done, result.counts.total),
    courseCompleted: result.courseCompleted,
    completedAt: result.completedAt,
    certificateCode: result.certificateCode,
  };
}

// ─── My progress (/inicio) ──────────────────────────────────────────────────
const TZ = "America/Sao_Paulo";

export type ContinueItem = {
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  trackSlug: string;
  lessonId: string;
  lessonTitle: string;
  lessonType: LessonType;
  moduleTitle: string;
  modulePosition: number;
  lessonNumber: number;
  lessonCount: number;
  percent: number;
};

export type TrackProgress = {
  slug: string;
  name: string;
  tagline: string;
  percent: number;
  coursesCompleted: number;
  coursesEnrolled: number;
  courseCount: number;
};

export type MyProgress = {
  continue: ContinueItem | null;
  courses: CourseCard[];
  tracks: TrackProgress[];
  stats: {
    lessonsCompleted: number;
    minutesStudied: number;
    coursesCompleted: number;
    streakDays: number;
    /** Last 7 local days (oldest first): whether there was any activity. */
    week: { date: string; active: boolean }[];
  };
};

function localDay(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

function shiftDay(day: string, delta: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Consecutive active days ending today (or yesterday, so the streak isn't lost before studying today). */
export function computeStreak(activeDays: Set<string>, today: string): number {
  let cursor = activeDays.has(today) ? today : shiftDay(today, -1);
  let streak = 0;
  while (activeDays.has(cursor)) {
    streak++;
    cursor = shiftDay(cursor, -1);
  }
  return streak;
}

async function activityDays(userId: string): Promise<Set<string>> {
  const rows = await db.execute<{ day: string }>(sql`
    select distinct to_char(ts at time zone ${TZ}, 'YYYY-MM-DD') as day
    from (
      select started_at as ts from lesson_progress where user_id = ${userId}
      union all select completed_at from lesson_progress where user_id = ${userId} and completed_at is not null
      union all select last_seen_at from lesson_progress where user_id = ${userId}
    ) a
    where ts > now() - interval '120 days'
  `);
  return new Set(Array.from(rows, (r) => r.day));
}

async function findContinue(userId: string, enrolled: CourseCard[], locale: Locale): Promise<ContinueItem | null> {
  const open = enrolled.filter((c) => !c.progress.completedAt && c.lessonCount > 0);
  if (open.length === 0) return null;

  // Most recently touched unfinished course; if none touched yet, the first enrolled one.
  const recent = await db
    .select({ courseId: lessonProgress.courseId })
    .from(lessonProgress)
    .where(eq(lessonProgress.userId, userId))
    .orderBy(desc(lessonProgress.lastSeenAt))
    .limit(50);
  const openIds = new Set(open.map((c) => c.id));
  const courseId = recent.find((r) => openIds.has(r.courseId))?.courseId ?? open[0].id;
  const course = open.find((c) => c.id === courseId)!;

  const { modules: syllabus, flat, resumeLessonId } = await loadSyllabus(userId, courseId, locale);
  const lesson = flat.find((l) => l.id === resumeLessonId);
  if (!lesson) return null;
  const mod = syllabus.find((m) => m.lessons.some((l) => l.id === lesson.id))!;
  return {
    courseId,
    courseSlug: course.slug,
    courseTitle: course.title,
    trackSlug: course.track.slug,
    lessonId: lesson.id,
    lessonTitle: lesson.title,
    lessonType: lesson.type,
    moduleTitle: mod.title,
    modulePosition: mod.position,
    lessonNumber: lesson.index + 1,
    lessonCount: flat.length,
    percent: course.progress.percent,
  };
}

export async function getMyProgress(userId: string, locale?: Locale): Promise<MyProgress> {
  const loc = locale ?? (await contentLocale());
  const [enrolled, trackList, days, [totals]] = await Promise.all([
    listEnrolledCourses(userId, loc),
    listTracks(userId, loc),
    activityDays(userId),
    db
      .select({
        lessonsCompleted: sql<number>`count(*)::int`,
        minutes: sql<number>`coalesce(sum(${lessons.durationMin}), 0)::int`,
      })
      .from(lessonProgress)
      .innerJoin(lessons, eq(lessons.id, lessonProgress.lessonId))
      .where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.status, "completed"))),
  ]);

  const today = localDay(new Date());
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = shiftDay(today, i - 6);
    return { date, active: days.has(date) };
  });

  return {
    continue: await findContinue(userId, enrolled, loc),
    courses: enrolled,
    tracks: trackList.map((t) => ({
      slug: t.slug,
      name: t.name,
      tagline: t.tagline,
      percent: t.percent,
      coursesCompleted: t.coursesCompleted,
      coursesEnrolled: t.courses.filter((c) => c.progress.enrolled).length,
      courseCount: t.courses.length,
    })),
    stats: {
      lessonsCompleted: totals?.lessonsCompleted ?? 0,
      minutesStudied: totals?.minutes ?? 0,
      coursesCompleted: enrolled.filter((c) => c.progress.completedAt).length,
      streakDays: computeStreak(days, today),
      week,
    },
  };
}

// ─── Certificates ───────────────────────────────────────────────────────────
export type CertificateItem = {
  code: string;
  issuedAt: Date;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  trackSlug: string;
  trackName: string;
};

export async function listMyCertificates(userId: string, locale?: Locale): Promise<CertificateItem[]> {
  const loc = locale ?? (await contentLocale());
  return db
    .select({
      code: certificates.code,
      issuedAt: certificates.issuedAt,
      courseId: courses.id,
      courseSlug: courses.slug,
      courseTitle: localized<string>(loc, courses.title, courses.titleEn),
      trackSlug: tracks.slug,
      trackName: tracks.name,
    })
    .from(certificates)
    .innerJoin(enrollments, eq(enrollments.id, certificates.enrollmentId))
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .innerJoin(tracks, eq(tracks.id, courses.trackId))
    .where(eq(enrollments.userId, userId))
    .orderBy(desc(certificates.issuedAt));
}

export type CertificateView = CertificateItem & {
  studentName: string;
  ownerId: string;
  durationMin: number;
  lessonCount: number;
};

/**
 * Certificate by its verification code. Codes are meant to be shared for
 * verification, so any signed-in user may view one.
 */
export async function getCertificateByCode(code: string, locale?: Locale): Promise<CertificateView | null> {
  const loc = locale ?? (await contentLocale());
  const [row] = await db
    .select({
      code: certificates.code,
      issuedAt: certificates.issuedAt,
      courseId: courses.id,
      courseSlug: courses.slug,
      courseTitle: localized<string>(loc, courses.title, courses.titleEn),
      trackSlug: tracks.slug,
      trackName: tracks.name,
      studentName: user.name,
      ownerId: user.id,
    })
    .from(certificates)
    .innerJoin(enrollments, eq(enrollments.id, certificates.enrollmentId))
    .innerJoin(user, eq(user.id, enrollments.userId))
    .innerJoin(courses, eq(courses.id, enrollments.courseId))
    .innerJoin(tracks, eq(tracks.id, courses.trackId))
    .where(eq(certificates.code, code.toUpperCase()))
    .limit(1);
  if (!row) return null;
  const [stats] = await db
    .select({
      durationMin: sql<number>`coalesce(sum(${lessons.durationMin}), 0)::int`,
      lessonCount: sql<number>`count(*)::int`,
    })
    .from(lessons)
    .where(eq(lessons.courseId, row.courseId));
  return { ...row, durationMin: stats?.durationMin ?? 0, lessonCount: stats?.lessonCount ?? 0 };
}
