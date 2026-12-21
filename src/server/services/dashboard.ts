import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { getOrSet } from "@/server/cache/cache";
import { DASHBOARD_PREFIX, invalidateDashboard } from "@/server/cache/keys";
import { db } from "@/server/db";
import type { Locale } from "@/i18n/config";
import { contentLocale } from "@/server/i18n/content";

/**
 * Admin dashboard metrics (SPEC module M3).
 *
 * - One raw SQL query per metric (drizzle `sql` template → parameterized, never string-concatenated).
 * - Each metric is cached in Redis on its own key `dashboard:v1:<metric>:<scope>` for 5 minutes
 *   (scope = "all" or a track slug). Writes that change enrollments/progress/catalog call
 *   `invalidateDashboard()` (src/server/cache/keys.ts), which drops every key under the prefix.
 * - Metrics that carry course/lesson names are cached per content locale:
 *   `dashboard:v1:<metric>:<scope>:<pt|en>` (same prefix, so invalidation still drops them all).
 * - One-click demo guests (user.is_guest) are left out of every metric.
 * - Each cached entry carries `computedAt`; the response's `updatedAt` is the OLDEST of them,
 *   i.e. "the data on screen is at least this fresh".
 *
 * The queries are documented with EXPLAIN output in docs/dashboard-sql.md.
 */

export const DASHBOARD_TTL_SECONDS = 300;

/** Calendar used for weekly buckets (weeks start on Monday, local time). */
const REPORT_TZ = "America/Sao_Paulo";

/** A lesson counts as abandoned when the student's last activity in the course is older than this. */
const ABANDONMENT_IDLE_DAYS = 14;
const WEEKS = 12;

export const DASHBOARD_TRACKS = ["flow", "focus", "mastery"] as const;
export type DashboardTrack = (typeof DASHBOARD_TRACKS)[number];

export function parseDashboardTrack(value: unknown): DashboardTrack | null {
  return typeof value === "string" && (DASHBOARD_TRACKS as readonly string[]).includes(value)
    ? (value as DashboardTrack)
    : null;
}

// ─── Shapes ─────────────────────────────────────────────────────────────────

export type DashboardKpis = {
  totalEnrollments: number;
  enrollmentsLast30d: number;
  enrollmentsPrev30d: number;
  /** Distinct students with lesson activity in the last 7 days. */
  activeStudents7d: number;
  /** Same, for the 7 days before that (any started/completed/last-seen event in the window). */
  activeStudentsPrev7d: number;
  completedEnrollments: number;
  /** completedEnrollments / totalEnrollments, 0..1 (0 when there are no enrollments). */
  completionRate: number;
  lessonsCompleted: number;
  lessonsCompletedLast30d: number;
  lessonsCompletedPrev30d: number;
};

export type WeeklyPoint = {
  /** Monday of the week, YYYY-MM-DD in America/Sao_Paulo. */
  weekStart: string;
  enrollments: number;
  /** Course completions (enrollments.completed_at) in that week. */
  completions: number;
};

export type CourseCompletion = {
  courseId: string;
  title: string;
  slug: string;
  track: DashboardTrack;
  enrollments: number;
  completed: number;
  /** 0..1 */
  completionRate: number;
};

export type TrackEnrollments = {
  track: DashboardTrack;
  name: string;
  enrollments: number;
  /** Share of all enrollments in scope, 0..1. */
  share: number;
};

export type AbandonmentRow = {
  lessonId: string;
  lessonTitle: string;
  /** 1-based position of the lesson in the course (across modules). */
  lessonNumber: number;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  track: DashboardTrack;
  abandoned: number;
  courseEnrollments: number;
  /** abandoned / courseEnrollments, 0..1 */
  rate: number;
};

type Cached<T> = { data: T; computedAt: string };

export type DashboardData = {
  track: DashboardTrack | null;
  kpis: DashboardKpis;
  enrollmentsPerWeek: WeeklyPoint[];
  completionByCourse: CourseCompletion[];
  enrollmentsByTrack: TrackEnrollments[];
  abandonment: AbandonmentRow[];
  /** ISO timestamp: oldest computedAt among the metrics shown. */
  updatedAt: string;
};

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * dashboard:v1:<metric>:<all|flow|focus|mastery>[:<locale>]. The locale suffix is used by
 * metrics that return localized names; every variant shares DASHBOARD_PREFIX, so
 * invalidateDashboard() still drops them all.
 */
export function dashboardCacheKey(metric: string, track: DashboardTrack | null, locale?: Locale): string {
  return `${DASHBOARD_PREFIX}${metric}:${track ?? "all"}${locale ? `:${locale}` : ""}`;
}

/** Reads one metric through the Redis cache and stamps when it was computed. */
function cached<T>(key: string, load: () => Promise<T>) {
  return getOrSet<Cached<T>>(key, DASHBOARD_TTL_SECONDS, async () => ({
    data: await load(),
    computedAt: new Date().toISOString(),
  }));
}

/** `AND t.slug = $n` when filtering by track; empty otherwise (keeps the unfiltered plan simple). */
function trackFilter(track: DashboardTrack | null): SQL {
  return track ? sql`and t.slug = ${track}` : sql``;
}

/**
 * `AND <alias>.user_id is not a demo guest`. Guests are throwaway one-click
 * accounts; their activity must not skew the real metrics.
 */
function notGuest(alias: "e" | "lp"): SQL {
  return sql`and not exists (select 1 from "user" gu where gu.id = ${sql.raw(alias)}.user_id and gu.is_guest)`;
}

/** Localized text column: `coalesce(<alias>.<col>_en, <alias>.<col>)` for English, else the pt column. */
function loc(locale: Locale, alias: "c" | "l", col: "title"): SQL {
  const pt = sql.raw(`${alias}.${col}`);
  return locale === "en" ? sql`coalesce(${sql.raw(`${alias}.${col}_en`)}, ${pt})` : pt;
}

// ─── Metric queries ─────────────────────────────────────────────────────────

/**
 * KPIs in one pass over each table using FILTER aggregates.
 * - Enrollments: total, last 30 days vs the 30 before (enrolled_at), completed (completed_at not null).
 * - Active students: distinct users whose lesson_progress.last_seen_at is within 7 days. last_seen_at
 *   is the latest touch of that row, so for the previous window we count any event
 *   (started/completed/last-seen) that falls inside it.
 * - Lessons completed: all-time and per 30-day window (lesson_progress.completed_at).
 */
async function queryKpis(track: DashboardTrack | null): Promise<DashboardKpis> {
  const rows = await db.execute<DashboardKpis>(sql`
    with scoped_courses as (
      select c.id
      from courses c
      join tracks t on t.id = c.track_id
      where true ${trackFilter(track)}
    ),
    enr as (
      select
        count(*)::int                                                              as total,
        count(*) filter (where e.enrolled_at >= now() - interval '30 days')::int    as last30,
        count(*) filter (where e.enrolled_at >= now() - interval '60 days'
                           and e.enrolled_at <  now() - interval '30 days')::int    as prev30,
        count(*) filter (where e.completed_at is not null)::int                     as completed
      from enrollments e
      where e.course_id in (select id from scoped_courses)
        ${notGuest("e")}
    ),
    act as (
      select
        count(distinct lp.user_id) filter (
          where lp.last_seen_at >= now() - interval '7 days')::int                  as active7,
        count(distinct lp.user_id) filter (
          where (lp.last_seen_at  >= now() - interval '14 days' and lp.last_seen_at  < now() - interval '7 days')
             or (lp.started_at    >= now() - interval '14 days' and lp.started_at    < now() - interval '7 days')
             or (lp.completed_at  >= now() - interval '14 days' and lp.completed_at  < now() - interval '7 days')
        )::int                                                                      as active_prev7,
        count(*) filter (where lp.status = 'completed')::int                        as lessons_completed,
        count(*) filter (where lp.completed_at >= now() - interval '30 days')::int  as lessons_last30,
        count(*) filter (where lp.completed_at >= now() - interval '60 days'
                           and lp.completed_at <  now() - interval '30 days')::int  as lessons_prev30
      from lesson_progress lp
      where lp.course_id in (select id from scoped_courses)
        ${notGuest("lp")}
    )
    select
      enr.total                                                 as "totalEnrollments",
      enr.last30                                                as "enrollmentsLast30d",
      enr.prev30                                                as "enrollmentsPrev30d",
      act.active7                                               as "activeStudents7d",
      act.active_prev7                                          as "activeStudentsPrev7d",
      enr.completed                                             as "completedEnrollments",
      coalesce(enr.completed::float8 / nullif(enr.total, 0), 0) as "completionRate",
      act.lessons_completed                                     as "lessonsCompleted",
      act.lessons_last30                                        as "lessonsCompletedLast30d",
      act.lessons_prev30                                        as "lessonsCompletedPrev30d"
    from enr, act
  `);
  return rows[0];
}

/**
 * Enrollments and course completions per week for the last 12 weeks (current week included).
 * generate_series builds the 12 Monday-based buckets so empty weeks come back as 0.
 * Each side is pre-aggregated with a range predicate (sargable on enrolled_at) before the join.
 */
async function queryEnrollmentsPerWeek(track: DashboardTrack | null): Promise<WeeklyPoint[]> {
  const rows = await db.execute<WeeklyPoint>(sql`
    with weeks as (
      select generate_series(
               date_trunc('week', now(), ${REPORT_TZ}) - make_interval(weeks => ${WEEKS - 1}),
               date_trunc('week', now(), ${REPORT_TZ}),
               interval '1 week'
             ) as week_start
    ),
    scoped_courses as (
      select c.id
      from courses c
      join tracks t on t.id = c.track_id
      where true ${trackFilter(track)}
    ),
    enrolled as (
      select date_trunc('week', e.enrolled_at, ${REPORT_TZ}) as week_start, count(*)::int as n
      from enrollments e
      where e.enrolled_at >= (select min(week_start) from weeks)
        and e.course_id in (select id from scoped_courses)
        ${notGuest("e")}
      group by 1
    ),
    completed as (
      select date_trunc('week', e.completed_at, ${REPORT_TZ}) as week_start, count(*)::int as n
      from enrollments e
      where e.completed_at >= (select min(week_start) from weeks)
        and e.course_id in (select id from scoped_courses)
        ${notGuest("e")}
      group by 1
    )
    select
      to_char(w.week_start at time zone ${REPORT_TZ}, 'YYYY-MM-DD') as "weekStart",
      coalesce(en.n, 0)                                            as "enrollments",
      coalesce(co.n, 0)                                            as "completions"
    from weeks w
    left join enrolled  en on en.week_start = w.week_start
    left join completed co on co.week_start = w.week_start
    order by w.week_start
  `);
  return [...rows];
}

/**
 * Completion rate per course = completed enrollments / enrollments (SPEC definition).
 * LEFT JOIN keeps published courses with no enrollments (rate 0). Drafts appear only if they
 * have enrollments. Ordered as the catalog is: track position, then position in track.
 */
async function queryCompletionByCourse(track: DashboardTrack | null, locale: Locale): Promise<CourseCompletion[]> {
  const rows = await db.execute<CourseCompletion>(sql`
    select
      c.id                                                                as "courseId",
      ${loc(locale, "c", "title")}                                        as "title",
      c.slug                                                              as "slug",
      t.slug                                                              as "track",
      count(e.id)::int                                                    as "enrollments",
      count(e.completed_at)::int                                          as "completed",
      coalesce(count(e.completed_at)::float8 / nullif(count(e.id), 0), 0) as "completionRate"
    from courses c
    join tracks t on t.id = c.track_id
    left join enrollments e on e.course_id = c.id ${notGuest("e")}
    where true ${trackFilter(track)}
    group by c.id, t.slug, t.position
    having c.status = 'published' or count(e.id) > 0
    order by t.position, c.position_in_track
  `);
  return [...rows];
}

/**
 * Enrollments per track and each track's share of the total (window sum over the grouped rows).
 * All tracks in scope are returned (LEFT JOINs) so the donut legend is stable.
 */
async function queryEnrollmentsByTrack(track: DashboardTrack | null): Promise<TrackEnrollments[]> {
  const rows = await db.execute<TrackEnrollments>(sql`
    select
      t.slug                                                                  as "track",
      t.name                                                                  as "name",
      count(e.id)::int                                                        as "enrollments",
      coalesce(count(e.id)::float8 / nullif(sum(count(e.id)) over (), 0), 0)  as "share"
    from tracks t
    left join courses c     on c.track_id = t.id
    left join enrollments e on e.course_id = c.id ${notGuest("e")}
    where true ${trackFilter(track)}
    group by t.id
    order by t.position
  `);
  return [...rows];
}

/**
 * Top-10 lessons by abandonment (SPEC M3 `abandonment_by_lesson`).
 *
 * 1. lesson_seq: each lesson's 1-based order in its course across modules
 *    (row_number over module.position, lesson.position).
 * 2. stalled: per NOT-completed enrollment, the furthest started and furthest completed lesson.
 *    Only enrollments whose last activity in the course (latest of enrolled_at / last_seen_at /
 *    completed_at) is older than 14 days are kept.
 * 3. stop_point: where the furthest progress stops —
 *      the furthest lesson if it is started-but-not-completed, otherwise the lesson right after
 *      the furthest completed one (lesson 1 when the student never completed anything).
 *    A stop past the last lesson (all lessons done but completed_at missing) has no lesson L
 *    and drops out in the join.
 * 4. Count per lesson, % of all enrollments in that course, ranked desc (ties: higher %, then title).
 */
async function queryAbandonment(track: DashboardTrack | null, locale: Locale): Promise<AbandonmentRow[]> {
  const rows = await db.execute<AbandonmentRow>(sql`
    with scoped_courses as (
      select c.id
      from courses c
      join tracks t on t.id = c.track_id
      where true ${trackFilter(track)}
    ),
    lesson_seq as (
      select
        l.id as lesson_id,
        l.course_id,
        row_number() over (partition by l.course_id order by m.position, l.position) as seq
      from lessons l
      join modules m on m.id = l.module_id
      where l.course_id in (select id from scoped_courses)
    ),
    stalled as (
      select
        e.course_id,
        max(s.seq) filter (where lp.status = 'started')   as max_started,
        max(s.seq) filter (where lp.status = 'completed') as max_completed
      from enrollments e
      left join lesson_progress lp on lp.user_id = e.user_id and lp.course_id = e.course_id
      left join lesson_seq s       on s.lesson_id = lp.lesson_id
      where e.completed_at is null
        and e.course_id in (select id from scoped_courses)
        ${notGuest("e")}
      group by e.id, e.course_id
      -- greatest() ignores NULLs: with no progress at all, last activity = enrolled_at.
      having greatest(max(e.enrolled_at), max(lp.last_seen_at), max(lp.completed_at))
             < now() - make_interval(days => ${ABANDONMENT_IDLE_DAYS})
    ),
    stop_point as (
      select
        course_id,
        case
          when coalesce(max_started, 0) > coalesce(max_completed, 0) then max_started
          else coalesce(max_completed, 0) + 1
        end as stop_seq
      from stalled
    ),
    course_enrollments as (
      select e.course_id, count(*)::int as enrolled
      from enrollments e
      where e.course_id in (select id from scoped_courses)
        ${notGuest("e")}
      group by e.course_id
    )
    select
      l.id                           as "lessonId",
      ${loc(locale, "l", "title")}  as "lessonTitle",
      s.seq::int                     as "lessonNumber",
      c.id                           as "courseId",
      ${loc(locale, "c", "title")}  as "courseTitle",
      c.slug                         as "courseSlug",
      t.slug                         as "track",
      count(*)::int                  as "abandoned",
      ce.enrolled                    as "courseEnrollments",
      count(*)::float8 / ce.enrolled as "rate"
    from stop_point sp
    join lesson_seq s          on s.course_id = sp.course_id and s.seq = sp.stop_seq
    join lessons l             on l.id = s.lesson_id
    join courses c             on c.id = s.course_id
    join tracks t              on t.id = c.track_id
    join course_enrollments ce on ce.course_id = c.id
    group by l.id, s.seq, c.id, t.slug, ce.enrolled
    order by "abandoned" desc, "rate" desc, "lessonTitle"
    limit 10
  `);
  return [...rows];
}

// ─── Public API ─────────────────────────────────────────────────────────────

/** All dashboard metrics, each read through its own Redis key (computed in parallel on miss). */
export async function getDashboard(track: DashboardTrack | null = null, locale?: Locale): Promise<DashboardData> {
  const lang = locale ?? (await contentLocale());
  const [kpis, weekly, byCourse, byTrack, abandonment] = await Promise.all([
    cached(dashboardCacheKey("kpis", track), () => queryKpis(track)),
    cached(dashboardCacheKey("enrollments_per_week", track), () => queryEnrollmentsPerWeek(track)),
    cached(dashboardCacheKey("completion_by_course", track, lang), () => queryCompletionByCourse(track, lang)),
    cached(dashboardCacheKey("enrollments_by_track", track), () => queryEnrollmentsByTrack(track)),
    cached(dashboardCacheKey("abandonment_by_lesson", track, lang), () => queryAbandonment(track, lang)),
  ]);

  const stamps = [kpis, weekly, byCourse, byTrack, abandonment].map((m) => m.computedAt).sort();

  return {
    track,
    kpis: kpis.data,
    enrollmentsPerWeek: weekly.data,
    completionByCourse: byCourse.data,
    enrollmentsByTrack: byTrack.data,
    abandonment: abandonment.data,
    updatedAt: stamps[0],
  };
}

/** Drops every cached dashboard metric (all scopes) and recomputes the requested scope. */
export async function refreshDashboard(track: DashboardTrack | null = null, locale?: Locale): Promise<DashboardData> {
  await invalidateDashboard();
  return getDashboard(track, locale);
}
