import type { SeedCourseEn } from "../types";

const course: SeedCourseEn = {
  slug: "sql-do-zero-ao-dashboard",
  title: "SQL from Zero to Dashboard",
  summary:
    "Learn to query, aggregate, and optimize data with SQL, all the way to building the metrics for a real dashboard.",
  descriptionMd: `SQL is the lingua franca of data: almost every company stores its information in relational databases, and anyone who can query them directly doesn't depend on anyone else to answer business questions. In this course you start from your first \`SELECT\` and get all the way to analytical queries with CTEs and window functions.

Throughout the course we use a fictional database for an online course platform, with the tables \`students\`, \`courses\`, \`lessons\`, \`enrollments\`, and \`progress\`. Each lesson comes with ready-made queries for you to adapt.

In the final module you learn why queries get slow, how indexes work, and how to turn all of this into reliable metrics — such as completion rate and weekly active students — ready to feed a dashboard.`,
  starterQuestions: [
    "What is the difference between WHERE and HAVING?",
    "Why did my LEFT JOIN turn into an INNER JOIN when I put a filter in the WHERE clause?",
    "How do I calculate a course's completion rate without dividing by zero?",
  ],
  modules: [
    {
      title: "Query fundamentals",
      lessons: [
        {
          title: "Your first SELECT: tables, rows, and columns",
          contentMd: `# Your first SELECT: tables, rows, and columns

*Video transcript and notes.*

Hi! In this lesson we'll write our first queries against the database we'll use throughout the course: the database of an online course platform.

## Tables, rows, and columns

A relational database organizes data into **tables**. Each **row** represents a record (a student, an enrollment) and each **column** represents an attribute (name, email, sign-up date). Every column has a **type**: \`integer\`, \`text\`, \`date\`, \`timestamp\`, \`boolean\`, and so on.

Our \`students\` table has the columns \`id\`, \`name\`, \`email\`, \`city\`, and \`created_at\`. The \`id\` column is the **primary key**: a unique value that identifies each row.

## The basic structure

\`\`\`sql
SELECT name, email
FROM students
WHERE city = 'Curitiba'
ORDER BY name ASC
LIMIT 10;
\`\`\`

Reading it out loud:

- **SELECT** chooses *which columns* appear in the result.
- **FROM** says *which table* the data comes from.
- **WHERE** filters *which rows* get in.
- **ORDER BY** sorts the result (\`ASC\` ascending is the default; \`DESC\` descending).
- **LIMIT** cuts the result down to the first N rows.

Without \`ORDER BY\`, the database **guarantees no order at all**. If you need the "first 10", always say first according to which criterion.

## Logical order of execution

A detail that confuses a lot of people: the database doesn't execute the query in the order you write it. The logical order is:

1. FROM (and JOINs)
2. WHERE
3. GROUP BY
4. HAVING
5. SELECT
6. ORDER BY
7. LIMIT

That's why an alias created in the SELECT, like \`SELECT name AS student\`, **cannot be used in the WHERE** — when the WHERE runs, the alias doesn't exist yet. In the ORDER BY, however, it can be used, because ORDER BY runs after SELECT.

## Expressions and aliases

You can compute new columns:

\`\`\`sql
SELECT
  name,
  created_at,
  CURRENT_DATE - created_at::date AS days_since_signup
FROM students
ORDER BY days_since_signup DESC;
\`\`\`

\`AS\` gives a name (alias) to the computed column.

## Avoid SELECT *

\`SELECT *\` brings back every column. It's great for exploring a table for the first time, but in queries that go to production or dashboards, prefer listing the columns: the result is smaller, faster, and doesn't break when someone adds a new column to the table.

## Summary

- SELECT chooses columns, FROM the table, WHERE filters rows, ORDER BY sorts, LIMIT limits.
- Without ORDER BY there is no guaranteed order.
- The logical order of execution explains why SELECT aliases don't work in the WHERE.

In the next lesson we'll go deeper into filtering with WHERE, including the special behavior of NULL.`,
        },
        {
          title: "Filtering with WHERE: operators, NULL, and LIKE",
          contentMd: `# Filtering with WHERE: operators, NULL, and LIKE

\`WHERE\` decides which rows get into the result. It evaluates a condition for each row and keeps only the rows where the condition is **true**.

## Comparison operators

| Operator | Meaning |
|---|---|
| \`=\` | equal |
| \`<>\` or \`!=\` | not equal |
| \`<\`, \`<=\`, \`>\`, \`>=\` | ordering comparisons |
| \`BETWEEN a AND b\` | between a and b, **inclusive** at both ends |
| \`IN (...)\` | belongs to a list |
| \`LIKE\` | pattern matching on text |
| \`IS NULL\` / \`IS NOT NULL\` | tests for the absence of a value |

## Combining conditions

Use \`AND\`, \`OR\`, and \`NOT\`. \`AND\` has higher precedence than \`OR\`, so **use parentheses** whenever you mix the two:

\`\`\`sql
-- 2026 enrollments in courses 3 or 7
SELECT *
FROM enrollments
WHERE (course_id = 3 OR course_id = 7)
  AND enrolled_at >= '2026-01-01';
\`\`\`

Without the parentheses, the query would return *all* enrollments in course 3 (from any year) plus those in course 7 in 2026. The cleanest form is \`course_id IN (3, 7)\`.

## Careful with BETWEEN and dates

\`enrolled_at BETWEEN '2026-01-01' AND '2026-01-31'\` on a \`timestamp\` column excludes almost all of the 31st, because \`'2026-01-31'\` means midnight on the 31st. The safe pattern for time ranges is **half-open**:

\`\`\`sql
WHERE enrolled_at >= '2026-01-01'
  AND enrolled_at <  '2026-02-01'
\`\`\`

## LIKE and patterns

- \`%\` matches any sequence of characters (including an empty one).
- \`_\` matches exactly one character.

\`\`\`sql
SELECT name, email
FROM students
WHERE email LIKE '%@example.com';
\`\`\`

In PostgreSQL, \`ILIKE\` does the same thing while ignoring upper and lower case. A pattern that starts with \`%\` usually can't use a regular index, which can make the query slow on large tables.

## NULL: the absence of a value

\`NULL\` means "unknown or nonexistent value." It is neither zero nor empty text. Any comparison with NULL using \`=\` or \`<>\` results in **unknown** (neither true nor false) — this is called **three-valued logic**. Since WHERE only keeps true rows, this query **never returns anything**:

\`\`\`sql
SELECT * FROM progress WHERE completed_at = NULL;  -- wrong!
\`\`\`

The right way is:

\`\`\`sql
SELECT * FROM progress WHERE completed_at IS NULL;  -- lessons not completed
\`\`\`

Another trap: \`WHERE city <> 'Recife'\` does **not** return students whose city is NULL. If you want to include them, write \`WHERE city <> 'Recife' OR city IS NULL\`, or use \`city IS DISTINCT FROM 'Recife'\`, which treats NULL as a comparable value.

## COALESCE

\`COALESCE(a, b, c)\` returns the first non-null argument. It's useful for displaying a default value:

\`\`\`sql
SELECT name, COALESCE(city, 'Not provided') AS city
FROM students;
\`\`\`

## Summary

- Use parentheses when mixing AND and OR.
- Prefer half-open ranges (>= start and < end) for dates.
- Never compare with \`= NULL\`; use \`IS NULL\`.
- Comparisons with NULL result in unknown, and the row is discarded by the WHERE.`,
        },
        {
          title: "JOINs: combining tables",
          contentMd: `# JOINs: combining tables

Relational databases avoid repeating information: the \`enrollments\` table stores only \`student_id\` and \`course_id\`, not the student's name or the course's title. To bring this information together we use **JOIN**. The \`enrollments.student_id\` column is a **foreign key** that points to \`students.id\`.

## INNER JOIN

\`INNER JOIN\` (or just \`JOIN\`) keeps only the combinations where the \`ON\` condition is true on both sides.

\`\`\`sql
SELECT s.name, c.title, e.enrolled_at
FROM enrollments e
JOIN students s ON s.id = e.student_id
JOIN courses c ON c.id = e.course_id;
\`\`\`

The aliases \`e\`, \`s\`, and \`c\` keep the query short and avoid ambiguity when two tables have columns with the same name (such as \`id\`).

If a student has no enrollments, they **don't appear** in the result of an INNER JOIN.

## LEFT JOIN

\`LEFT JOIN\` keeps **all rows from the left table**, even without a match. When there is no match, the columns from the right table come back as NULL.

\`\`\`sql
-- All students, with or without an enrollment
SELECT s.name, e.course_id
FROM students s
LEFT JOIN enrollments e ON e.student_id = s.id;
\`\`\`

A classic use is finding records **without** a match — the so-called *anti-join*:

\`\`\`sql
-- Students who never enrolled
SELECT s.name
FROM students s
LEFT JOIN enrollments e ON e.student_id = s.id
WHERE e.id IS NULL;
\`\`\`

## The filter-in-WHERE trap

This is the most common mistake with LEFT JOIN. Suppose you want all students and, when there is one, their enrollment in course 5:

\`\`\`sql
-- WRONG: turns into an INNER JOIN
SELECT s.name, e.enrolled_at
FROM students s
LEFT JOIN enrollments e ON e.student_id = s.id
WHERE e.course_id = 5;
\`\`\`

For students with no enrollment in course 5, \`e.course_id\` is NULL, the condition \`NULL = 5\` is unknown, and the WHERE discards the row. Result: the LEFT JOIN behaves like an INNER JOIN. The fix is to move the filter on the right table into the **ON**:

\`\`\`sql
-- RIGHT
SELECT s.name, e.enrolled_at
FROM students s
LEFT JOIN enrollments e
  ON e.student_id = s.id
 AND e.course_id = 5;
\`\`\`

Rule of thumb: in a LEFT JOIN, filters on the **left** table go in the WHERE; filters on the **right** table go in the ON.

## Other types

- **RIGHT JOIN**: the mirror image of LEFT JOIN. It can almost always be rewritten as a LEFT JOIN by swapping the order of the tables, which makes reading more consistent.
- **FULL OUTER JOIN**: keeps the unmatched rows from both sides.
- **CROSS JOIN**: Cartesian product — every row of A combined with every row of B. Useful for generating grids (for example, all courses × all weeks).

## Watch out for row multiplication

If a student has 3 enrollments, they appear 3 times after the JOIN with \`enrollments\`. If you then join with \`progress\` (several rows per enrollment), the rows multiply again. Summing or counting after that can produce inflated numbers. When the numbers look too high, check the **granularity**: what does one row represent after each JOIN? A common solution is to aggregate each table before joining (we'll see this with CTEs).

## Summary

- INNER JOIN: only rows with a match.
- LEFT JOIN: all rows from the left, NULL when there is no match.
- Filters on the right table of a LEFT JOIN go in the ON.
- \`LEFT JOIN ... WHERE right.id IS NULL\` finds records without a match.`,
        },
      ],
    },
    {
      title: "Aggregation and analysis",
      lessons: [
        {
          title: "GROUP BY, HAVING, and aggregate functions",
          contentMd: `# GROUP BY, HAVING, and aggregate functions

*Video transcript and notes.*

Until now, each row of the result corresponded to one row of the table. In this lesson we'll **summarize** many rows into one: how many enrollments each course has, the average number of lessons completed, and so on.

## Aggregate functions

| Function | What it does |
|---|---|
| \`COUNT(*)\` | counts rows, including those with NULL |
| \`COUNT(column)\` | counts only the **non-null** values of the column |
| \`COUNT(DISTINCT column)\` | counts distinct non-null values |
| \`SUM(column)\` | sum |
| \`AVG(column)\` | average, **ignoring NULLs** |
| \`MIN\` / \`MAX\` | smallest and largest value |

The difference between \`COUNT(*)\` and \`COUNT(column)\` is used a lot in practice. In the \`progress\` table, the \`completed_at\` column is NULL while the lesson hasn't been finished. So:

\`\`\`sql
SELECT
  COUNT(*)            AS lessons_started,
  COUNT(completed_at) AS lessons_completed
FROM progress;
\`\`\`

A single query gives both counts.

## GROUP BY

\`GROUP BY\` splits the rows into groups and applies the aggregation to each group:

\`\`\`sql
SELECT course_id, COUNT(*) AS enrollments
FROM enrollments
GROUP BY course_id
ORDER BY enrollments DESC;
\`\`\`

Golden rule: every column in the SELECT that is **not** inside an aggregate function must be in the GROUP BY. If you select \`course_id\` and \`title\`, group by both (or by a primary key that the title depends on).

## WHERE versus HAVING

Both filter, but at different moments:

- **WHERE** filters **rows before** grouping. It cannot use aggregate functions.
- **HAVING** filters **groups after** grouping. It's where you use \`COUNT\`, \`SUM\`, etc. in conditions.

\`\`\`sql
-- Courses with more than 50 enrollments made in 2026
SELECT course_id, COUNT(*) AS enrollments
FROM enrollments
WHERE enrolled_at >= '2026-01-01'   -- filters rows
GROUP BY course_id
HAVING COUNT(*) > 50;                -- filters groups
\`\`\`

Whenever a filter can go in the WHERE, put it there: the database discards rows earlier and groups less data.

## Conditional aggregation

To count different things in the same query, use \`CASE\` inside the aggregation, or PostgreSQL's \`FILTER\`:

\`\`\`sql
SELECT
  course_id,
  COUNT(*) AS enrollments,
  COUNT(*) FILTER (WHERE status = 'completed') AS completed,
  SUM(CASE WHEN status = 'canceled' THEN 1 ELSE 0 END) AS canceled
FROM enrollments
GROUP BY course_id;
\`\`\`

## Watch out for AVG and NULL

\`AVG(grade)\` ignores rows where \`grade\` is NULL. If NULL means "the student didn't take the test" and you want to count that as zero, write \`AVG(COALESCE(grade, 0))\`. The two averages answer different questions — decide which one makes sense before putting it on the dashboard.

## Integer division

In PostgreSQL, \`7 / 2\` results in \`3\`, because both operands are integers. To get \`3.5\`, convert one of the sides: \`7::numeric / 2\` or \`7 * 1.0 / 2\`. This will be essential when we calculate rates.

## Summary

- COUNT(*) counts rows; COUNT(column) ignores NULLs.
- Columns outside aggregations must be in the GROUP BY.
- WHERE filters rows before grouping; HAVING filters groups afterward.
- FILTER and CASE allow several conditional counts in a single query.`,
        },
        {
          title: "CTEs: readable queries with WITH",
          contentMd: `# CTEs: readable queries with WITH

Analytical queries grow fast. A **CTE** (*Common Table Expression*) lets you give a name to a subquery and use it as if it were a temporary table, laying out the logic in readable steps.

## Syntax

\`\`\`sql
WITH cte_name AS (
  SELECT ...
)
SELECT ...
FROM cte_name;
\`\`\`

You can chain several CTEs separated by commas, and each one can use the previous ones.

## Example: lessons completed per student in each course

We want to know, for each enrollment, how many lessons the student completed and what percentage of the course that represents.

\`\`\`sql
WITH total_lessons AS (
  SELECT mo.course_id, COUNT(*) AS total
  FROM lessons l
  JOIN modules mo ON mo.id = l.module_id
  GROUP BY mo.course_id
),
completed AS (
  SELECT p.enrollment_id, COUNT(*) AS done
  FROM progress p
  WHERE p.completed_at IS NOT NULL
  GROUP BY p.enrollment_id
)
SELECT
  e.id AS enrollment_id,
  e.course_id,
  COALESCE(c.done, 0) AS done,
  t.total,
  ROUND(100.0 * COALESCE(c.done, 0) / t.total, 1) AS pct
FROM enrollments e
JOIN total_lessons t ON t.course_id = e.course_id
LEFT JOIN completed c ON c.enrollment_id = e.id;
\`\`\`

Notice three good practices:

1. **Each CTE has a clear granularity**: \`total_lessons\` has one row per course; \`completed\`, one row per enrollment. Aggregating before joining avoids the row multiplication we saw in the JOINs lesson.
2. **LEFT JOIN + COALESCE**: enrollments with no completed lessons appear with 0 instead of disappearing.
3. **100.0** forces decimal division instead of integer division.

## CTE versus subquery

The same logic could be written with subqueries nested in the FROM. The result is the same, but the CTE:

- reads from top to bottom, like a recipe;
- lets you reuse the same block several times in the query;
- makes debugging easier: you can run just the final \`SELECT\`, swapping it for \`SELECT * FROM completed\` to inspect one step.

About performance: in modern versions of PostgreSQL, simple CTEs referenced only once are usually "inlined" by the optimizer, at no extra cost. If you want to force the database to compute the CTE only once and store the result, there's the option \`WITH name AS MATERIALIZED (...)\`.

## Recursive CTEs

With \`WITH RECURSIVE\`, a CTE can reference itself. It's used to traverse hierarchies (categories and subcategories, org charts) or to generate sequences:

\`\`\`sql
WITH RECURSIVE days AS (
  SELECT DATE '2026-01-01' AS day
  UNION ALL
  SELECT day + 1 FROM days WHERE day < DATE '2026-01-31'
)
SELECT day FROM days;
\`\`\`

PostgreSQL also has \`generate_series\`, which does this more directly. Generating every day of a period is useful for dashboards: with a LEFT JOIN starting from the list of days, days without any activity show up as zero instead of disappearing from the chart.

## Summary

- CTEs give names to the steps of a query and improve readability.
- Aggregate in separate CTEs before joining to keep the granularity correct.
- WITH RECURSIVE handles hierarchies and sequences.`,
        },
        {
          title: "Window functions: ROW_NUMBER and running totals",
          contentMd: `# Window functions: ROW_NUMBER and running totals

GROUP BY collapses several rows into one. **Window functions** perform calculations over a set of related rows, but **keep all the rows** in the result. They're recognizable by the \`OVER\` clause.

## Anatomy of OVER

\`\`\`sql
function() OVER (
  PARTITION BY group_column
  ORDER BY order_column
)
\`\`\`

- **PARTITION BY** splits the rows into independent groups (like a GROUP BY that doesn't collapse).
- **ORDER BY** defines the order within each partition.

## ROW_NUMBER: numbering rows

\`ROW_NUMBER()\` assigns 1, 2, 3... within each partition. The most common use is getting **the first (or last) record of each group**:

\`\`\`sql
-- Last lesson accessed by each student
WITH ordered AS (
  SELECT
    student_id,
    lesson_id,
    accessed_at,
    ROW_NUMBER() OVER (
      PARTITION BY student_id
      ORDER BY accessed_at DESC
    ) AS rn
  FROM accesses
)
SELECT student_id, lesson_id, accessed_at
FROM ordered
WHERE rn = 1;
\`\`\`

Note that we need the CTE: window functions are calculated after the WHERE, so you can't write \`WHERE ROW_NUMBER() ... = 1\` directly.

## ROW_NUMBER, RANK, and DENSE_RANK

All three number rows, but they handle ties differently. For grades 10, 9, 9, 8:

| Grade | ROW_NUMBER | RANK | DENSE_RANK |
|---|---|---|---|
| 10 | 1 | 1 | 1 |
| 9 | 2 | 2 | 2 |
| 9 | 3 | 2 | 2 |
| 8 | 4 | 4 | 3 |

- ROW_NUMBER never repeats (the tiebreak is arbitrary if the ORDER BY isn't unique).
- RANK repeats on ties and **skips** positions.
- DENSE_RANK repeats and **doesn't skip**.

## Running totals

An aggregation with \`OVER (ORDER BY ...)\` becomes a **cumulative** calculation:

\`\`\`sql
WITH per_day AS (
  SELECT enrolled_at::date AS day, COUNT(*) AS new_enrollments
  FROM enrollments
  GROUP BY 1
)
SELECT
  day,
  new_enrollments,
  SUM(new_enrollments) OVER (ORDER BY day) AS running_total
FROM per_day
ORDER BY day;
\`\`\`

With \`PARTITION BY course_id\`, the running total restarts for each course.

## Moving averages with frames

The **frame** defines exactly which rows go into the window. A 7-day moving average:

\`\`\`sql
AVG(new_enrollments) OVER (
  ORDER BY day
  ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
) AS moving_avg_7d
\`\`\`

Moving averages smooth out daily noise and work great in line charts. Note: \`ROWS\` counts rows, not days. If there are days without any rows, the window covers more than 7 calendar days — generate the complete series of days first (with \`generate_series\`) to avoid this.

## LAG and LEAD

\`LAG(column)\` accesses the value from the previous row; \`LEAD(column)\`, from the next one. Perfect for changes over time:

\`\`\`sql
SELECT
  week,
  active,
  active - LAG(active) OVER (ORDER BY week) AS change
FROM active_per_week;
\`\`\`

They're also useful for measuring the time between events, such as the days between one lesson and the next for the same student.

## Share of the total

A window function with no ORDER BY and no PARTITION BY sees all the rows:

\`\`\`sql
SELECT course_id, enrollments,
       ROUND(100.0 * enrollments / SUM(enrollments) OVER (), 1) AS pct_of_total
FROM enrollments_per_course;
\`\`\`

## Summary

- Window functions calculate over groups of rows without collapsing them.
- ROW_NUMBER + the filter rn = 1 solves "the last record of each group".
- SUM(...) OVER (ORDER BY ...) produces running totals; frames produce moving averages.
- LAG and LEAD compare a row with the previous or the next one.`,
        },
      ],
    },
    {
      title: "Performance and dashboard",
      lessons: [
        {
          title: "Indexes and why queries get slow",
          contentMd: `# Indexes and why queries get slow

*Video transcript and notes.*

A query that runs in milliseconds with a thousand rows can take minutes with a hundred million. In this lesson we understand why, and the main tool for fixing it: **indexes**.

## Sequential scan

Without a suitable index, to answer \`WHERE email = 'ana@example.com'\` the database has to read **every row** of the table and test them one by one. This is called a **sequential scan**. The cost grows linearly with the size of the table.

## What an index is

An index is an auxiliary structure, maintained by the database, that lets it find rows without reading the whole table — like the index at the back of a book. The default type in most relational databases is the **B-tree**: a balanced, sorted tree in which finding a value requires traversing only a few levels, even with millions of rows.

\`\`\`sql
CREATE INDEX idx_students_email ON students (email);
\`\`\`

B-trees help with equality (\`=\`), ranges (\`<\`, \`>\`, \`BETWEEN\`), \`ORDER BY\` on the indexed column, and \`LIKE 'prefix%'\` (with the appropriate collation setting). Primary keys and \`UNIQUE\` constraints already create indexes automatically. **Foreign keys, in PostgreSQL, do not** — if you do a lot of JOINs on \`enrollments.student_id\`, create an index on that column.

## Composite indexes and the prefix rule

\`\`\`sql
CREATE INDEX idx_enr_course_date ON enrollments (course_id, enrolled_at);
\`\`\`

This index is sorted first by \`course_id\` and, within each course, by \`enrolled_at\`. It helps with:

- \`WHERE course_id = 5\`
- \`WHERE course_id = 5 AND enrolled_at >= '2026-06-01'\`

But it helps little with \`WHERE enrolled_at >= '2026-06-01'\` on its own, because that column isn't the **leftmost prefix** of the index. Put the columns filtered by equality first, and then those filtered by range.

## Why the index is sometimes ignored

1. **A function on the column**: \`WHERE LOWER(email) = '...'\` or \`WHERE DATE(created_at) = '...'\` doesn't use a simple index on \`email\` or \`created_at\`. Rewrite it as a range (\`created_at >= day AND created_at < day + 1\`) or create an **expression index**: \`CREATE INDEX ON students (LOWER(email));\`.
2. **Low selectivity**: if the filter returns a large part of the table (for example, \`status = 'active'\` on 90% of the rows), reading everything sequentially is cheaper, and the optimizer chooses that on purpose.
3. **LIKE with a leading wildcard**: \`'%term'\` can't take advantage of the B-tree's ordering.
4. **Outdated statistics**: the optimizer decides based on table statistics; the \`ANALYZE\` command updates them.

## EXPLAIN: see the plan

\`\`\`sql
EXPLAIN ANALYZE
SELECT * FROM enrollments WHERE student_id = 42;
\`\`\`

\`EXPLAIN\` shows the plan the database intends to use; with \`ANALYZE\`, it executes the query and shows actual times. Look for \`Seq Scan\` on large tables and compare the estimated rows with the actual ones — large differences indicate bad statistics. Careful: \`EXPLAIN ANALYZE\` really executes the query, including an UPDATE or DELETE.

## Indexes have a cost

Every INSERT, UPDATE, and DELETE also has to update the indexes, and each index takes up disk space. Don't create an index for every column: create them for the filters and JOINs you actually use frequently.

## Other causes of slowness

- Fetching too many columns and rows (\`SELECT *\` with no filter).
- JOINs that multiply rows before aggregating.
- Queries executed in a loop by the application, one per item (the "N+1" problem).

## Summary

- Without an index, the database does a sequential scan.
- B-tree is the default index; composite indexes follow the leftmost prefix rule.
- Functions on the column and low-selectivity filters prevent the use of the index.
- Use EXPLAIN ANALYZE to confirm what the database is doing.`,
        },
        {
          title: "Building metrics for a dashboard",
          contentMd: `# Building metrics for a dashboard

A dashboard is only useful if people trust the numbers. In this lesson we bring together everything we've seen to build metrics for a course platform with explicit definitions.

## Step 1: define the metric in words

Before the SQL, write down the definition. "Completion rate" can mean different things:

- percentage of **enrollments** that reached 100% of the lessons;
- percentage of **lessons started** that were completed;
- percentage of students who completed **at least one** course.

Pick one, and document the **numerator**, the **denominator**, and the **period**. In this course we use: *completion rate = enrollments with all lessons completed ÷ total enrollments in the course*.

## Step 2: completion rate per course

\`\`\`sql
WITH total_lessons AS (
  SELECT mo.course_id, COUNT(*) AS total
  FROM lessons l
  JOIN modules mo ON mo.id = l.module_id
  GROUP BY mo.course_id
),
done AS (
  SELECT enrollment_id, COUNT(*) AS done
  FROM progress
  WHERE completed_at IS NOT NULL
  GROUP BY enrollment_id
),
enrollment_status AS (
  SELECT
    e.course_id,
    COALESCE(d.done, 0) >= t.total AS finished
  FROM enrollments e
  JOIN total_lessons t ON t.course_id = e.course_id
  LEFT JOIN done d ON d.enrollment_id = e.id
)
SELECT
  course_id,
  COUNT(*) AS enrollments,
  COUNT(*) FILTER (WHERE finished) AS completed,
  ROUND(
    100.0 * COUNT(*) FILTER (WHERE finished) / NULLIF(COUNT(*), 0),
    1
  ) AS completion_rate_pct
FROM enrollment_status
GROUP BY course_id
ORDER BY completion_rate_pct DESC;
\`\`\`

Important details:

- **NULLIF(COUNT(*), 0)** turns a zero denominator into NULL. Dividing by NULL results in NULL, instead of a division-by-zero error.
- **100.0** avoids integer division.
- The **LEFT JOIN** ensures that enrollments with no completed lessons count in the denominator.

## Step 3: active students per week

"Active" also needs a definition. Here: a student with at least one lesson access during the week.

\`\`\`sql
SELECT
  DATE_TRUNC('week', accessed_at) AS week,
  COUNT(DISTINCT student_id) AS active_students
FROM accesses
WHERE accessed_at >= CURRENT_DATE - INTERVAL '12 weeks'
GROUP BY 1
ORDER BY 1;
\`\`\`

\`DATE_TRUNC('week', ...)\` rounds each date down to the start of the week (Monday, in PostgreSQL). **COUNT(DISTINCT)** is essential: a student who accessed 30 lessons in the week counts once.

## Step 4: where students drop off

To find the "drop-off point", count how many enrollments completed each lesson, in course order:

\`\`\`sql
SELECT
  l.position,
  l.title,
  COUNT(p.id) FILTER (WHERE p.completed_at IS NOT NULL) AS completed
FROM lessons l
JOIN modules mo ON mo.id = l.module_id
LEFT JOIN progress p ON p.lesson_id = l.id
WHERE mo.course_id = 3
GROUP BY l.position, l.title
ORDER BY l.position;
\`\`\`

A sharp drop between two consecutive lessons is a signal to review the content of that lesson. This is a **funnel**.

## Best practices for dashboards

1. **Show the denominator** alongside the rate: 80% of 5 enrollments is very different from 80% of 5,000.
2. **Fix the period** and keep it visible ("last 12 weeks").
3. **Beware of incomplete cohorts**: students who enrolled yesterday haven't had time to finish yet. Compare completion rates between cohorts of the same age (for example, "completed within 30 days of enrolling").
4. **Save the queries as views** (\`CREATE VIEW vw_completion_rate AS ...\`) so that the dashboard and the analyses use the same definition.
5. **Test with known cases**: a course with no enrollments, a student who completed everything, a student who did nothing.

## Summary

- Define the numerator, denominator, and period before writing SQL.
- Use NULLIF to avoid division by zero and 100.0 to avoid integer division.
- COUNT(DISTINCT) for active users; per-lesson funnels reveal drop-off points.
- Views keep a single official definition of each metric.`,
        },
      ],
    },
  ],
};

export default course;
