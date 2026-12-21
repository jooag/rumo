# Admin dashboard: SQL and caching

Code: [`src/server/services/dashboard.ts`](../src/server/services/dashboard.ts). API: `GET /api/v1/admin/dashboard[?track=flow|focus|mastery]` and `POST /api/v1/admin/dashboard/refresh` (both admin-only). The `/admin` page calls the service directly from a server component, so there is no HTTP hop.

## Design

- **One raw SQL query per metric.** Each is a drizzle `sql` template, so values like the track slug, time zone and intervals are sent as bind parameters and never concatenated into the SQL string. All aggregation runs in Postgres; TypeScript only renames and formats.
- **Redis read-through cache per metric.** The key is `dashboard:v1:<metric>:<scope>`, where `scope` is `all` or a track slug (the two metrics that carry course/lesson titles add `:<pt|en>`; guests are excluded from every metric), and the TTL is 300 s (`getOrSet` in `src/server/cache/cache.ts`). On a miss, the five queries run in parallel. Each cached value stores its own `computedAt`. The response's `updatedAt` is the **oldest** of the five, shown in the UI as "Atualizado em …".
- **Invalidation.** Any write that changes enrollments, progress or the catalog calls `invalidateDashboard()` (`src/server/cache/keys.ts`). It deletes `dashboard:v1:*` with `SCAN` + `UNLINK`, never `KEYS`. The "Atualizar" button calls `POST …/refresh`, which runs the same invalidation and then recomputes.
- **Fail-open.** If Redis is down, the queries run uncached. Each one takes 0.2–1.4 ms on the seed data (EXPLAIN ANALYZE, section by section below).
- **Track filter.** This is an optional `AND t.slug = $1` fragment, added only when a track is chosen, so the unfiltered plan is unaffected. Every scope has its own cache key.
- **Time.** Rolling windows use `now()` (UTC instants). Weekly buckets are Monday weeks in `America/Sao_Paulo` (`date_trunc('week', ts, tz)`).

Counts are cast to `int` and ratios to `float8`, so postgres.js returns JS numbers rather than strings. Rates are `x / nullif(n, 0)`, coalesced to 0, so they always fall in **0..1**.

## 1. KPIs: `dashboard:v1:kpis:*`

| Field                                       | Definition                                                                                                                                                                                                                                               |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `totalEnrollments`                          | `count(*)` of enrollments                                                                                                                                                                                                                                |
| `enrollmentsLast30d` / `enrollmentsPrev30d` | `enrolled_at` in `[now-30d, now)` / `[now-60d, now-30d)`                                                                                                                                                                                                 |
| `activeStudents7d`                          | distinct `lesson_progress.user_id` with `last_seen_at >= now-7d`                                                                                                                                                                                         |
| `activeStudentsPrev7d`                      | distinct users with any of `started_at`/`completed_at`/`last_seen_at` in `[now-14d, now-7d)`. `last_seen_at` only holds the _latest_ touch, so the earlier window has to look at every timestamp. For the current window this reduces to `last_seen_at`. |
| `completionRate`                            | `count(completed_at) / count(*)` over enrollments (SPEC definition)                                                                                                                                                                                      |
| `lessonsCompleted` (+ 30-day windows)       | `lesson_progress` rows with `status = 'completed'` (windows on `completed_at`)                                                                                                                                                                           |

```sql
with scoped_courses as (select c.id from courses c join tracks t on t.id = c.track_id where true /* and t.slug = $1 */),
enr as (
  select count(*)::int as total,
         count(*) filter (where e.enrolled_at >= now() - interval '30 days')::int as last30,
         count(*) filter (where e.enrolled_at >= now() - interval '60 days'
                            and e.enrolled_at <  now() - interval '30 days')::int as prev30,
         count(*) filter (where e.completed_at is not null)::int as completed
  from enrollments e where e.course_id in (select id from scoped_courses)
),
act as (
  select count(distinct lp.user_id) filter (where lp.last_seen_at >= now() - interval '7 days')::int as active7,
         count(distinct lp.user_id) filter (where /* any event in [now-14d, now-7d) */ ...)::int as active_prev7,
         count(*) filter (where lp.status = 'completed')::int as lessons_completed,
         ...
  from lesson_progress lp where lp.course_id in (select id from scoped_courses)
)
select ..., coalesce(enr.completed::float8 / nullif(enr.total, 0), 0) as "completionRate", ...
from enr, act;
```

`FILTER` aggregates compute every KPI in **one pass per table**, with no separate count queries. The two aggregates are combined with a cartesian join of two single-row CTEs (`from enr, act`).

EXPLAIN (93 enrollments, 390 progress rows): one aggregate over `enrollments` and one over `lesson_progress`, each a hash semi-join to `scoped_courses`, plus a sort of `lesson_progress` by `user_id` for the `count(distinct …)` aggregates. Execution time is **~0.8–1.1 ms**. With seq scans disabled, the planner uses `enrollments_course_completed_idx (course_id, completed_at)` and `lesson_progress_user_course_idx (user_id, course_id)`.

## 2. Enrollments per week (12 weeks, zero-filled): `dashboard:v1:enrollments_per_week:*`

```sql
with weeks as (
  select generate_series(date_trunc('week', now(), $tz) - make_interval(weeks => 11),
                         date_trunc('week', now(), $tz), interval '1 week') as week_start
),
scoped_courses as (...),
enrolled as (
  select date_trunc('week', e.enrolled_at, $tz) as week_start, count(*)::int as n
  from enrollments e
  where e.enrolled_at >= (select min(week_start) from weeks)       -- range predicate → enrolled_at index
    and e.course_id in (select id from scoped_courses)
  group by 1
),
completed as ( /* same on enrollments.completed_at */ )
select to_char(w.week_start at time zone $tz, 'YYYY-MM-DD') as "weekStart",
       coalesce(en.n, 0) as "enrollments", coalesce(co.n, 0) as "completions"
from weeks w
left join enrolled en  on en.week_start = w.week_start
left join completed co on co.week_start = w.week_start
order by w.week_start;
```

`generate_series` always produces exactly 12 Monday buckets, so weeks without enrollments return `0` and the chart has no gaps. Each side is aggregated before the join, which keeps it at 12 × 1 rows and avoids a 12 × N join. The second series, course completions per week, shares the same unit as enrollments, so the chart needs only one y-axis.

EXPLAIN: a merge left join of the 12 `weeks` rows against two `HashAggregate`s (one per side). Execution time is **~0.5 ms**. With seq scans off: `Bitmap Index Scan on enrollments_enrolled_at_idx` for the enrolled side, plus `enrollments_course_completed_idx` for the completions side.

## 3. Completion rate per course: `dashboard:v1:completion_by_course:*`

```sql
select c.id, c.title, c.slug, t.slug as track,
       count(e.id)::int as enrollments,
       count(e.completed_at)::int as completed,
       coalesce(count(e.completed_at)::float8 / nullif(count(e.id), 0), 0) as "completionRate"
from courses c
join tracks t on t.id = c.track_id
left join enrollments e on e.course_id = c.id
where true /* and t.slug = $1 */
group by c.id, t.slug, t.position
having c.status = 'published' or count(e.id) > 0
order by t.position, c.position_in_track;
```

The `LEFT JOIN` keeps published courses that have no enrollments, at rate 0. `count(e.completed_at)` counts only non-null values, which is exactly "completed enrollments". The output is in catalog order, and the UI groups it by track.

EXPLAIN: hash right join of enrollments to courses, then `HashAggregate` over the 9 course groups, then a sort by `(t.position, c.position_in_track)`. Execution time is **~0.2 ms**. With seq scans off, the planner uses `courses_track_position_idx` and `enrollments_course_completed_idx (course_id, completed_at)`, which covers both the join key and the counted column.

## 4. Enrollments by track: `dashboard:v1:enrollments_by_track:*`

```sql
select t.slug as track, t.name,
       count(e.id)::int as enrollments,
       coalesce(count(e.id)::float8 / nullif(sum(count(e.id)) over (), 0), 0) as share
from tracks t
left join courses c     on c.track_id = t.id
left join enrollments e on e.course_id = c.id
where true /* and t.slug = $1 */
group by t.id
order by t.position;
```

`sum(count(*)) over ()` is a window function evaluated over the grouped rows. It yields each track's share in the same query, with no second query for the total. All tracks are always returned, so the donut legend stays stable.

EXPLAIN: two hash right joins (courses → tracks, enrollments → courses), then `HashAggregate` and `WindowAgg` over the 3 track rows. Execution time is **~0.3 ms**.

## 5. Top-10 lessons by abandonment: `dashboard:v1:abandonment_by_lesson:*`

SPEC definition: for each lesson L, count the enrolled students whose furthest progress in the course stops at L, whose course is not completed, and whose last activity in the course is more than 14 days old. "Stops at L" means L is started but not completed, or L is the next lesson after their last completed one. Each row shows the count and the percentage of that course's enrollments.

```sql
with scoped_courses as (...),
lesson_seq as (            -- 1-based order of each lesson in its course, across modules
  select l.id as lesson_id, l.course_id,
         row_number() over (partition by l.course_id order by m.position, l.position) as seq
  from lessons l join modules m on m.id = l.module_id
  where l.course_id in (select id from scoped_courses)
),
stalled as (               -- one row per NOT-completed enrollment idle > 14 days
  select e.course_id,
         max(s.seq) filter (where lp.status = 'started')   as max_started,
         max(s.seq) filter (where lp.status = 'completed') as max_completed
  from enrollments e
  left join lesson_progress lp on lp.user_id = e.user_id and lp.course_id = e.course_id
  left join lesson_seq s       on s.lesson_id = lp.lesson_id
  where e.completed_at is null and e.course_id in (select id from scoped_courses)
  group by e.id, e.course_id
  having greatest(max(e.enrolled_at), max(lp.last_seen_at), max(lp.completed_at))
         < now() - make_interval(days => 14)
),
stop_point as (            -- where the furthest progress stops
  select course_id,
         case when coalesce(max_started, 0) > coalesce(max_completed, 0) then max_started
              else coalesce(max_completed, 0) + 1 end as stop_seq
  from stalled
),
course_enrollments as (select course_id, count(*)::int as enrolled from enrollments ... group by course_id)
select l.id, l.title, s.seq as "lessonNumber", c.id, c.title, c.slug, t.slug as track,
       count(*)::int as abandoned, ce.enrolled as "courseEnrollments",
       count(*)::float8 / ce.enrolled as rate
from stop_point sp
join lesson_seq s on s.course_id = sp.course_id and s.seq = sp.stop_seq
join lessons l on l.id = s.lesson_id
join courses c on c.id = s.course_id
join tracks t on t.id = c.track_id
join course_enrollments ce on ce.course_id = c.id
group by l.id, s.seq, c.id, t.slug, ce.enrolled
order by abandoned desc, rate desc, l.title
limit 10;
```

How each part of the definition maps to the SQL:

- **Course order across modules.** `row_number()` over `(module.position, lesson.position)` turns "next lesson" into `seq + 1`, even when the next lesson is in the following module.
- **Furthest progress.** Compare the furthest _started_ lesson with the furthest _completed_ one. If the started lesson is further, the student stopped inside it (L = that lesson). Otherwise L is the lesson after the furthest completed one. A student who never completed anything gets L = lesson 1. That includes students who enrolled and never opened a lesson, which is a real drop-off point.
- **Not completed.** `e.completed_at is null`.
- **Idle for more than 14 days.** Last activity is the latest of `last_seen_at` and `completed_at` for the course's progress rows. `greatest()` ignores NULLs, so a student with no progress at all falls back to `enrolled_at`.
- **Past the end.** If every lesson is completed but `completed_at` is missing, `stop_seq` is greater than the lesson count. There is no lesson L, so the join drops the row.
- **Percentage.** The denominator is all enrollments in L's course, completed ones included.

EXPLAIN (seed: 93 enrollments, 390 progress rows) runs in this order:

1. `WindowAgg` over lessons sorted by `(course_id, module.position, lesson.position)`, for `lesson_seq` (67 rows).
2. A hash right join of `lesson_progress` to the 76 not-completed enrollments on `(user_id, course_id)` (261 rows).
3. `HashAggregate` grouped by `e.id`, with the 14-day `HAVING` filter. It keeps 26 rows and removes 50.
4. A hash join to `lesson_seq` on `(course_id, seq = stop_seq)`, then index scans on `lessons_pkey`, `courses_pkey`, `tracks_pkey` for the 26 stop points.
5. `GroupAggregate` over the 18 distinct lessons, then `Sort` on `(count desc, rate desc, title)` and `Limit 10`.

Execution time is **~1.3–1.4 ms** — the heaviest of the five, and still far below one cache-miss budget per metric. With seq scans off, every join is index-backed: `lesson_progress_user_course_idx (user_id, course_id)` for the progress lookup, `lessons_course_id_idx`, `enrollments_course_completed_idx`, `enrollments_user_course_uq`, and the primary keys for lessons, courses and tracks.

## Indexes

All five queries are covered by indexes that already exist in the schema:

| Index                                                        | Used by                                                  |
| ------------------------------------------------------------ | -------------------------------------------------------- |
| `enrollments_course_completed_idx (course_id, completed_at)` | per-course counts and completion counts (queries 1 to 5) |
| `enrollments_enrolled_at_idx (enrolled_at)`                  | 30-day windows, weekly range (queries 1 and 2)           |
| `lesson_progress_user_course_idx (user_id, course_id)`       | per-enrollment progress join (query 5)                   |
| `lessons_course_id_idx (course_id)`                          | course lesson sequence (query 5)                         |
| `courses_track_position_idx (track_id, position_in_track)`   | track filter and catalog order                           |

On the seed data every table fits in 1 to 9 heap pages (93 enrollments, 390 progress rows, 67 lessons), so the planner correctly chooses seq scans and hash joins. The index usage above was confirmed by re-running `EXPLAIN ANALYZE` with `SET enable_seqscan = off`. Combined with the 5-minute cache, no new index is needed at this scale.

Two optional indexes would help at much larger volumes (100k+ progress rows). Exact Drizzle definitions — add them to the matching table's index list in `src/server/db/schema.ts` and run `npm run db:generate`:

```ts
// lesson_progress: turns "active students (7 days)" into a range scan over the
// index instead of a full scan + sort for count(distinct user_id).
index("lesson_progress_last_seen_idx").on(t.lastSeenAt),

// enrollments: the weekly completions series scans only completed rows
// (partial: ~18% of the table) instead of filtering all of them.
index("enrollments_completed_at_idx")
  .on(t.completedAt)
  .where(sql`${t.completedAt} is not null`),
```

## Known limits

- `activeStudentsPrev7d` is a lower bound. `lesson_progress` keeps one row per (user, lesson) with only the latest `last_seen_at`, so a visit in the previous week that was followed by another visit to the same lesson this week is not counted. An exact answer would need an activity log table.
- Metrics count every user's enrollments. Only students can enroll in the seed; admins have no enrollments.
- After a write, a cached scope can stay stale for up to 5 minutes only if a writer forgets to call `invalidateDashboard()`.
