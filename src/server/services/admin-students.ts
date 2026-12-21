import "server-only";
import { and, count, desc, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/server/db";
import { courses, enrollments, lessonProgress, lessons, tracks, user } from "@/server/db/schema";
import type { Locale } from "@/i18n/config";
import { contentLocale, localized } from "@/server/i18n/content";

export type StudentCourse = {
  courseId: string;
  title: string;
  track: string;
  progressPct: number;
  completed: boolean;
};

export type StudentRow = {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
  enrollments: number;
  completedCourses: number;
  completedLessons: number;
  lastActivityAt: Date | null;
  courses: StudentCourse[];
};

export type StudentList = {
  items: StudentRow[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  stats: { students: number; active7d: number; withoutEnrollment: number };
};

/** Escapes LIKE wildcards so the search term is matched literally. */
const likeEscape = (s: string) => s.replace(/[\\%_]/g, "\\$&");

/**
 * Paginated student list (role = student) with enrollment counters and last activity
 * (latest lesson_progress.last_seen_at, falling back to the latest enrollment).
 * Search matches name or e-mail, case-insensitive. One-click demo guests
 * (user.is_guest) are left out of the list and of every count.
 */
export async function listStudents({
  q = "",
  page = 1,
  pageSize = 20,
  locale,
}: {
  q?: string;
  page?: number;
  pageSize?: number;
  locale?: Locale;
}): Promise<StudentList> {
  const lang = locale ?? (await contentLocale());
  const realStudents = and(eq(user.role, "student"), eq(user.isGuest, false))!;
  const conditions: SQL[] = [realStudents];
  if (q) {
    const term = `%${likeEscape(q)}%`;
    conditions.push(or(ilike(user.name, term), ilike(user.email, term))!);
  }
  const where = and(...conditions);

  const enr = db
    .select({
      userId: enrollments.userId,
      n: count().as("enr_n"),
      done: count(enrollments.completedAt).as("enr_done"),
      lastEnrolled: sql<Date>`max(${enrollments.enrolledAt})`.as("last_enrolled"),
    })
    .from(enrollments)
    .groupBy(enrollments.userId)
    .as("enr");
  const prog = db
    .select({
      userId: lessonProgress.userId,
      done: sql<number>`count(*) filter (where ${lessonProgress.status} = 'completed')`.as("prog_done"),
      lastSeen: sql<Date>`max(${lessonProgress.lastSeenAt})`.as("last_seen"),
    })
    .from(lessonProgress)
    .groupBy(lessonProgress.userId)
    .as("prog");

  const lastActivity = sql<Date | null>`greatest(${prog.lastSeen}, ${enr.lastEnrolled})`;

  const [rows, [{ total }], [stats]] = await Promise.all([
    db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
        enrollments: sql<number>`coalesce(${enr.n}, 0)::int`,
        completedCourses: sql<number>`coalesce(${enr.done}, 0)::int`,
        completedLessons: sql<number>`coalesce(${prog.done}, 0)::int`,
        lastActivityAt: lastActivity,
      })
      .from(user)
      .leftJoin(enr, eq(enr.userId, user.id))
      .leftJoin(prog, eq(prog.userId, user.id))
      .where(where)
      .orderBy(sql`${lastActivity} desc nulls last`, user.name)
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(user).where(where),
    db
      .select({
        students: count(),
        active7d: sql<number>`count(*) filter (where exists (
          select 1 from ${lessonProgress} lp
          where lp.user_id = "user".id and lp.last_seen_at > now() - interval '7 days'))`.mapWith(Number),
        withoutEnrollment: sql<number>`count(*) filter (where not exists (
          select 1 from ${enrollments} e where e.user_id = "user".id))`.mapWith(Number),
      })
      .from(user)
      .where(realStudents),
  ]);

  const ids = rows.map((r) => r.id);
  const courseRows = ids.length
    ? await db
        .select({
          userId: enrollments.userId,
          courseId: courses.id,
          title: localized<string>(lang, courses.title, courses.titleEn),
          track: tracks.slug,
          completedAt: enrollments.completedAt,
          totalLessons: sql<number>`(select count(*) from ${lessons} l where l.course_id = ${courses.id})`.mapWith(
            Number,
          ),
          doneLessons: sql<number>`(select count(*) from ${lessonProgress} lp
            where lp.user_id = ${enrollments.userId} and lp.course_id = ${courses.id} and lp.status = 'completed')`.mapWith(
            Number,
          ),
        })
        .from(enrollments)
        .innerJoin(courses, eq(courses.id, enrollments.courseId))
        .innerJoin(tracks, eq(tracks.id, courses.trackId))
        .where(inArray(enrollments.userId, ids))
        .orderBy(desc(enrollments.enrolledAt))
    : [];

  const byUser = new Map<string, StudentCourse[]>();
  for (const c of courseRows) {
    const list = byUser.get(c.userId) ?? [];
    list.push({
      courseId: c.courseId,
      title: c.title,
      track: c.track,
      completed: c.completedAt !== null,
      progressPct: c.completedAt
        ? 100
        : c.totalLessons > 0
          ? Math.min(100, Math.round((c.doneLessons / c.totalLessons) * 100))
          : 0,
    });
    byUser.set(c.userId, list);
  }

  return {
    items: rows.map((r) => ({
      ...r,
      lastActivityAt: r.lastActivityAt ? new Date(r.lastActivityAt) : null,
      courses: byUser.get(r.id) ?? [],
    })),
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    stats: { students: stats.students, active7d: stats.active7d, withoutEnrollment: stats.withoutEnrollment },
  };
}
