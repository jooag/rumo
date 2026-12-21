import "server-only";
import { and, asc, count, eq, max, sql, type SQL } from "drizzle-orm";
import type { Locale } from "@/i18n/config";
import { db, type Database } from "@/server/db";
import { courses, enrollments, lessons, modules, tracks, user, type Course, type Lesson, type Module } from "@/server/db/schema";
import { getSession, type AuthSession } from "@/server/auth/guards";
import { contentLocale, localized, pick } from "@/server/i18n/content";
import { regenerateLessonSummary, regenerateLessonSummaryDetailed } from "@/server/ai/summaries";
import { lessonSourceHash } from "@/server/ai/summary-hash";
import { invalidateDashboard } from "@/server/cache/keys";
import type {
  CourseCreateInput,
  CourseUpdateInput,
  LessonCreateInput,
  LessonUpdateInput,
  ReorderInput,
} from "@/lib/admin-schemas";

/**
 * Admin CRUD for the course catalog (courses → modules → lessons).
 *
 * Invariants kept here:
 * - module positions are 1..n per course and lesson positions 1..n per module (unique constraints);
 *   moves go through a two-phase update (park at negative positions, then write final ones).
 * - lessons.course_id always equals its module's course_id.
 * - every curriculum change bumps courses.updated_at: the tutor answer cache keys on it as the
 *   course content version. The course row update also serializes concurrent edits (row lock).
 * - every write invalidates the dashboard cache.
 *
 * Localization: reads return the current content locale (English column with Portuguese
 * fallback). Updates made while the locale is "en" write the *_en columns; "pt" writes the
 * Portuguese columns. Creates write the given text to both, so a new item exists in both
 * languages. The AI summary (and its staleness hash) stays based on the Portuguese text.
 *
 * Demo guests (user.is_guest admins): see only their own drafts among guest-created courses,
 * may edit only courses they created, and may never publish (DEMO_READ_ONLY → 403).
 * Every function that takes an optional trailing `viewer` falls back to the request session.
 */

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Executor = Database | Tx;

export type AdminErrorCode = "NOT_FOUND" | "CONFLICT" | "INVALID" | "DEMO_READ_ONLY";

/** Domain error; the API layer maps NOT_FOUND→404, CONFLICT→409, INVALID→400, DEMO_READ_ONLY→403. */
export class AdminError extends Error {
  constructor(
    readonly code: AdminErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AdminError";
  }
}

const notFound = (what: string) => new AdminError("NOT_FOUND", `${what} não encontrado(a).`);

// ─── Viewer / demo guests ───────────────────────────────────────────────────

type Viewer = AuthSession | null;

/** The explicit viewer, else the current request's session (null outside a request). */
async function resolveViewer(viewer?: Viewer): Promise<Viewer> {
  if (viewer !== undefined) return viewer;
  try {
    return await getSession();
  } catch {
    return null;
  }
}

/** True for one-click demo accounts (user.is_guest). */
export function isGuestSession(session: Viewer | undefined): boolean {
  return Boolean(session && (session.user as { isGuest?: boolean }).isGuest);
}

/**
 * Guests see a course unless another guest created it (other visitors' drafts stay private):
 * created_by is null, or its creator is not a guest, or it is the viewer's own course.
 */
function guestVisibility(viewer: Viewer): SQL | undefined {
  if (!viewer || !isGuestSession(viewer)) return undefined;
  return sql`(${courses.createdBy} is null or ${courses.createdBy} = ${viewer.user.id} or not exists (
    select 1 from ${user} cu where cu.id = ${courses.createdBy} and cu.is_guest))`;
}

export const DEMO_EDIT_MESSAGE = "Na demonstração, só é possível editar cursos criados por você.";
export const DEMO_PUBLISH_MESSAGE = "Na demonstração, publicar cursos está desabilitado.";

/**
 * Throws DEMO_READ_ONLY when the viewer is a demo guest and the course was not created by
 * them. No-op for real admins and for unknown courses (the caller reports NOT_FOUND).
 */
export async function assertGuestCanEdit(
  session: Viewer | undefined,
  courseId: string,
  exec: Executor = db,
): Promise<void> {
  if (!session || !isGuestSession(session)) return;
  const [row] = await exec.select({ createdBy: courses.createdBy }).from(courses).where(eq(courses.id, courseId));
  if (!row) return;
  if (row.createdBy !== session.user.id) throw new AdminError("DEMO_READ_ONLY", DEMO_EDIT_MESSAGE);
}

// ─── Localization helpers ───────────────────────────────────────────────────

const nonEmpty = <T>(a: T[] | null | undefined) => (a && a.length > 0 ? a : null);

function localizeCourse<T extends Course>(c: T, locale: Locale): T {
  if (locale !== "en") return c;
  return {
    ...c,
    title: pick(locale, c.title, c.titleEn),
    summary: pick(locale, c.summary, c.summaryEn),
    descriptionMd: pick(locale, c.descriptionMd, c.descriptionMdEn),
    starterQuestions: pick(locale, c.starterQuestions, nonEmpty(c.starterQuestionsEn)),
  };
}

function localizeModule<T extends Module>(m: T, locale: Locale): T {
  return locale === "en" ? { ...m, title: pick(locale, m.title, m.titleEn) } : m;
}

function localizeLesson<T extends Pick<Lesson, "title" | "titleEn" | "contentMd" | "contentMdEn">>(
  l: T,
  locale: Locale,
): T {
  if (locale !== "en") return l;
  const summary =
    "aiSummary" in l
      ? { aiSummary: pick(locale, (l as Partial<Lesson>).aiSummary ?? null, (l as Partial<Lesson>).aiSummaryEn) }
      : {};
  return { ...l, ...summary, title: pick(locale, l.title, l.titleEn), contentMd: pick(locale, l.contentMd, l.contentMdEn) };
}

// ─── Helpers ────────────────────────────────────────────────────────────────

// lessonSourceHash (sha256 of title + content) comes from src/server/ai/summary-hash.ts,
// shared with the AI summary generator — a single definition keeps staleness detection
// and regeneration in sync.

export type SummaryState = "missing" | "fresh" | "stale";

function summaryState(l: Pick<Lesson, "title" | "contentMd" | "aiSummary" | "aiSummarySourceHash">): SummaryState {
  if (!l.aiSummary) return "missing";
  if (!l.aiSummarySourceHash) return "fresh";
  return l.aiSummarySourceHash === lessonSourceHash(l.title, l.contentMd) ? "fresh" : "stale";
}

export function slugify(input: string): string {
  return (
    input
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/g, "") || "curso"
  );
}

async function uniqueSlug(exec: Executor, title: string): Promise<string> {
  const base = slugify(title);
  const rows = await exec
    .select({ slug: courses.slug })
    .from(courses)
    .where(sql`${courses.slug} = ${base} or ${courses.slug} like ${`${base}-%`}`);
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) {
    const candidate = `${base}-${i}`;
    if (!taken.has(candidate)) return candidate;
  }
}

function isUniqueViolation(err: unknown): boolean {
  const e = ((err as { cause?: unknown })?.cause ?? err) as { code?: string };
  return e?.code === "23505";
}

async function trackIdFor(exec: Executor, slug: string): Promise<number> {
  const [row] = await exec.select({ id: tracks.id }).from(tracks).where(eq(tracks.slug, slug));
  if (!row) throw new AdminError("INVALID", "Trilha inexistente.");
  return row.id;
}

async function nextPositionInTrack(exec: Executor, trackId: number): Promise<number> {
  const [row] = await exec
    .select({ max: max(courses.positionInTrack) })
    .from(courses)
    .where(eq(courses.trackId, trackId));
  return (row?.max ?? 0) + 1;
}

/** Locks the course row (serializes concurrent curriculum edits) and bumps its content version. */
async function lockAndBumpCourse(tx: Tx, courseId: string): Promise<void> {
  const rows = await tx
    .update(courses)
    .set({ updatedAt: new Date() })
    .where(eq(courses.id, courseId))
    .returning({ id: courses.id });
  if (rows.length === 0) throw notFound("Curso");
}

/** Rewrites module positions to 1..n following `orderedIds` (all modules of the course). */
async function writeModuleOrder(tx: Tx, courseId: string, orderedIds: string[]): Promise<void> {
  await tx
    .update(modules)
    .set({ position: sql`-${modules.position} - 1` })
    .where(eq(modules.courseId, courseId));
  for (const [i, id] of orderedIds.entries()) {
    await tx
      .update(modules)
      .set({ position: i + 1 })
      .where(and(eq(modules.id, id), eq(modules.courseId, courseId)));
  }
}

/** Parks the matching lessons at unique negative positions (keeping their relative order). */
async function parkLessons(tx: Tx, where: SQL): Promise<void> {
  await tx.execute(sql`
    update ${lessons} set position = -p.rn
    from (
      select id, row_number() over (order by module_id, position) as rn
      from ${lessons} where ${where}
    ) p
    where ${lessons.id} = p.id
  `);
}

/** Restores 1..n positions for lessons still parked (negative), per module, in original order. */
async function unparkRemaining(tx: Tx, courseId: string): Promise<void> {
  await tx.execute(sql`
    update ${lessons} set position = p.rn
    from (
      select id, row_number() over (partition by module_id order by position desc) as rn
      from ${lessons} where ${lessons.courseId} = ${courseId} and ${lessons.position} < 0
    ) p
    where ${lessons.id} = p.id
  `);
}

async function writeLessonOrder(tx: Tx, moduleId: string, orderedIds: string[], courseId: string): Promise<void> {
  for (const [i, id] of orderedIds.entries()) {
    await tx
      .update(lessons)
      .set({ position: i + 1, moduleId, courseId })
      .where(and(eq(lessons.id, id), eq(lessons.courseId, courseId)));
  }
}

async function moduleLessonIds(tx: Tx, moduleId: string): Promise<string[]> {
  const rows = await tx
    .select({ id: lessons.id })
    .from(lessons)
    .where(eq(lessons.moduleId, moduleId))
    .orderBy(asc(lessons.position));
  return rows.map((r) => r.id);
}

function moveItem<T>(list: T[], item: T, toIndex: number): T[] {
  const rest = list.filter((x) => x !== item);
  const idx = Math.max(0, Math.min(rest.length, toIndex));
  return [...rest.slice(0, idx), item, ...rest.slice(idx)];
}

/** A published course with no lessons would be an empty page for students. */
async function unpublishIfEmpty(tx: Tx, courseId: string): Promise<void> {
  const [{ n }] = await tx.select({ n: count() }).from(lessons).where(eq(lessons.courseId, courseId));
  if (n === 0) await tx.update(courses).set({ status: "draft" }).where(eq(courses.id, courseId));
}

const afterWrite = () => invalidateDashboard();

// ─── Courses ────────────────────────────────────────────────────────────────

export type AdminCourseListItem = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  level: Course["level"];
  status: Course["status"];
  track: string;
  trackName: string;
  positionInTrack: number;
  modules: number;
  lessons: number;
  durationMin: number;
  enrollments: number;
  completions: number;
  updatedAt: Date;
};

/**
 * Every course (drafts included) with curriculum and enrollment counters, in the current
 * content locale. Demo guests don't see drafts created by other guests.
 */
export async function listCourses(viewer?: Viewer): Promise<AdminCourseListItem[]> {
  const [locale, who] = await Promise.all([contentLocale(), resolveViewer(viewer)]);
  const mc = db
    .select({ courseId: modules.courseId, n: count().as("module_n") })
    .from(modules)
    .groupBy(modules.courseId)
    .as("mc");
  const lc = db
    .select({
      courseId: lessons.courseId,
      n: count().as("lesson_n"),
      minutes: sql<number>`coalesce(sum(${lessons.durationMin}), 0)::int`.as("minutes"),
    })
    .from(lessons)
    .groupBy(lessons.courseId)
    .as("lc");
  const ec = db
    .select({
      courseId: enrollments.courseId,
      n: count().as("enroll_n"),
      done: count(enrollments.completedAt).as("done_n"),
    })
    .from(enrollments)
    .groupBy(enrollments.courseId)
    .as("ec");

  return db
    .select({
      id: courses.id,
      slug: courses.slug,
      title: localized<string>(locale, courses.title, courses.titleEn),
      summary: localized<string>(locale, courses.summary, courses.summaryEn),
      level: courses.level,
      status: courses.status,
      track: tracks.slug,
      trackName: tracks.name,
      positionInTrack: courses.positionInTrack,
      modules: sql<number>`coalesce(${mc.n}, 0)::int`,
      lessons: sql<number>`coalesce(${lc.n}, 0)::int`,
      durationMin: sql<number>`coalesce(${lc.minutes}, 0)::int`,
      enrollments: sql<number>`coalesce(${ec.n}, 0)::int`,
      completions: sql<number>`coalesce(${ec.done}, 0)::int`,
      updatedAt: courses.updatedAt,
    })
    .from(courses)
    .innerJoin(tracks, eq(tracks.id, courses.trackId))
    .leftJoin(mc, eq(mc.courseId, courses.id))
    .leftJoin(lc, eq(lc.courseId, courses.id))
    .leftJoin(ec, eq(ec.courseId, courses.id))
    .where(guestVisibility(who))
    .orderBy(asc(tracks.position), asc(courses.positionInTrack), asc(courses.title));
}

export type AdminLesson = Omit<Lesson, "aiSummarySourceHash"> & { summaryState: SummaryState };
export type AdminModule = { id: string; title: string; position: number; lessons: AdminLesson[] };
export type AdminCourseTree = Course & {
  track: string;
  trackName: string;
  enrollments: number;
  completions: number;
  modules: AdminModule[];
};

/** Course editor data in the current content locale (null when missing or hidden from a guest). */
export async function getCourseTree(id: string, viewer?: Viewer): Promise<AdminCourseTree | null> {
  const [locale, who] = await Promise.all([contentLocale(), resolveViewer(viewer)]);
  const [row] = await db
    .select({ course: courses, track: tracks.slug, trackName: tracks.name })
    .from(courses)
    .innerJoin(tracks, eq(tracks.id, courses.trackId))
    .where(and(eq(courses.id, id), guestVisibility(who)));
  if (!row) return null;

  const [mods, less, [enr]] = await Promise.all([
    db.select().from(modules).where(eq(modules.courseId, id)).orderBy(asc(modules.position)),
    db.select().from(lessons).where(eq(lessons.courseId, id)).orderBy(asc(lessons.position)),
    db
      .select({ n: count(), done: count(enrollments.completedAt) })
      .from(enrollments)
      .where(eq(enrollments.courseId, id)),
  ]);

  const byModule = new Map<string, AdminLesson[]>();
  for (const l of less) {
    const { aiSummarySourceHash, ...rest } = l;
    const list = byModule.get(l.moduleId) ?? [];
    // Staleness is computed on the Portuguese source, before localizing.
    list.push({ ...localizeLesson(rest, locale), summaryState: summaryState({ ...l, aiSummarySourceHash }) });
    byModule.set(l.moduleId, list);
  }

  return {
    ...localizeCourse(row.course, locale),
    track: row.track,
    trackName: row.trackName,
    enrollments: enr?.n ?? 0,
    completions: enr?.done ?? 0,
    modules: mods.map((m) => ({
      id: m.id,
      title: pick(locale, m.title, m.titleEn),
      position: m.position,
      lessons: byModule.get(m.id) ?? [],
    })),
  };
}

type CourseCreate = { [K in keyof CourseCreateInput]-?: NonNullable<CourseCreateInput[K]> };

/** Creates a draft; the given text fills both the Portuguese and the English columns. */
export async function createCourse(input: CourseCreate, createdBy: string): Promise<Course> {
  const locale = await contentLocale();
  const attempt = (salt?: string) =>
    db.transaction(async (tx) => {
      const trackId = await trackIdFor(tx, input.track);
      const slug = salt ? `${slugify(input.title)}-${salt}` : await uniqueSlug(tx, input.title);
      const [course] = await tx
        .insert(courses)
        .values({
          trackId,
          positionInTrack: await nextPositionInTrack(tx, trackId),
          slug,
          title: input.title,
          titleEn: input.title,
          summary: input.summary,
          summaryEn: input.summary,
          descriptionMd: input.descriptionMd,
          descriptionMdEn: input.descriptionMd,
          level: input.level,
          starterQuestions: input.starterQuestions,
          starterQuestionsEn: input.starterQuestions,
          status: "draft",
          createdBy,
        })
        .returning();
      return course;
    });

  let course: Course;
  try {
    course = await attempt();
  } catch (err) {
    // Two admins creating the same title at the same time: retry once with a random suffix.
    if (!isUniqueViolation(err)) throw err;
    course = await attempt(Math.random().toString(36).slice(2, 6));
  }
  await afterWrite();
  return localizeCourse(course, locale);
}

/**
 * Updates course details. Translatable fields go to the *_en columns when the content
 * locale is English. Demo guests may only edit their own courses and never publish.
 */
export async function updateCourse(id: string, patch: CourseUpdateInput, viewer?: Viewer): Promise<Course> {
  const [locale, who] = await Promise.all([contentLocale(), resolveViewer(viewer)]);
  const en = locale === "en";
  const course = await db.transaction(async (tx) => {
    const [current] = await tx.select().from(courses).where(eq(courses.id, id)).for("update");
    if (!current) throw notFound("Curso");
    await assertGuestCanEdit(who, id, tx);
    if (isGuestSession(who) && patch.status === "published") {
      throw new AdminError("DEMO_READ_ONLY", DEMO_PUBLISH_MESSAGE);
    }

    const values: Partial<typeof courses.$inferInsert> = { updatedAt: new Date() };
    if (patch.title !== undefined) values[en ? "titleEn" : "title"] = patch.title;
    if (patch.summary !== undefined) values[en ? "summaryEn" : "summary"] = patch.summary;
    if (patch.descriptionMd !== undefined) values[en ? "descriptionMdEn" : "descriptionMd"] = patch.descriptionMd;
    if (patch.level !== undefined) values.level = patch.level;
    if (patch.starterQuestions !== undefined) {
      values[en ? "starterQuestionsEn" : "starterQuestions"] = patch.starterQuestions;
    }
    if (patch.track !== undefined) {
      const trackId = await trackIdFor(tx, patch.track);
      if (trackId !== current.trackId) {
        values.trackId = trackId;
        values.positionInTrack = await nextPositionInTrack(tx, trackId);
      }
    }
    if (patch.status !== undefined && patch.status !== current.status) {
      if (patch.status === "published") {
        const [{ n }] = await tx.select({ n: count() }).from(lessons).where(eq(lessons.courseId, id));
        if (n === 0) throw new AdminError("INVALID", "Adicione pelo menos uma aula antes de publicar.");
      }
      values.status = patch.status;
    }
    // The slug stays stable on rename so student links keep working.
    const [updated] = await tx.update(courses).set(values).where(eq(courses.id, id)).returning();
    return updated;
  });
  await afterWrite();
  return localizeCourse(course, locale);
}

/** Deletes a course and everything under it. `confirmSlug` must equal the course slug. */
export async function deleteCourse(id: string, confirmSlug: string | null, viewer?: Viewer): Promise<void> {
  const who = await resolveViewer(viewer);
  const [current] = await db.select({ slug: courses.slug }).from(courses).where(eq(courses.id, id));
  if (!current) throw notFound("Curso");
  await assertGuestCanEdit(who, id);
  if (confirmSlug !== current.slug) {
    throw new AdminError("INVALID", "Confirme a exclusão enviando ?confirm=<slug do curso>.");
  }
  await db.delete(courses).where(eq(courses.id, id));
  await afterWrite();
}

// ─── Modules ────────────────────────────────────────────────────────────────

/** Appends a module; the title fills both the Portuguese and the English column. */
export async function createModule(courseId: string, title: string, viewer?: Viewer) {
  const [locale, who] = await Promise.all([contentLocale(), resolveViewer(viewer)]);
  const mod = await db.transaction(async (tx) => {
    await assertGuestCanEdit(who, courseId, tx);
    await lockAndBumpCourse(tx, courseId);
    const [row] = await tx
      .select({ max: max(modules.position) })
      .from(modules)
      .where(eq(modules.courseId, courseId));
    const [created] = await tx
      .insert(modules)
      .values({ courseId, title, titleEn: title, position: (row?.max ?? 0) + 1 })
      .returning();
    return created;
  });
  await afterWrite();
  return localizeModule(mod, locale);
}

export async function updateModule(id: string, patch: { title?: string; position?: number }, viewer?: Viewer) {
  const [locale, who] = await Promise.all([contentLocale(), resolveViewer(viewer)]);
  const mod = await db.transaction(async (tx) => {
    const [current] = await tx.select().from(modules).where(eq(modules.id, id));
    if (!current) throw notFound("Módulo");
    await assertGuestCanEdit(who, current.courseId, tx);
    await lockAndBumpCourse(tx, current.courseId);

    if (patch.title !== undefined) {
      await tx
        .update(modules)
        .set(locale === "en" ? { titleEn: patch.title } : { title: patch.title })
        .where(eq(modules.id, id));
    }
    if (patch.position !== undefined) {
      const siblings = await tx
        .select({ id: modules.id })
        .from(modules)
        .where(eq(modules.courseId, current.courseId))
        .orderBy(asc(modules.position));
      const order = moveItem(
        siblings.map((s) => s.id),
        id,
        patch.position - 1,
      );
      await writeModuleOrder(tx, current.courseId, order);
    }
    const [updated] = await tx.select().from(modules).where(eq(modules.id, id));
    return updated;
  });
  await afterWrite();
  return localizeModule(mod, locale);
}

export async function deleteModule(id: string, viewer?: Viewer): Promise<void> {
  const who = await resolveViewer(viewer);
  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(modules).where(eq(modules.id, id));
    if (!current) throw notFound("Módulo");
    await assertGuestCanEdit(who, current.courseId, tx);
    await lockAndBumpCourse(tx, current.courseId);
    await tx.delete(modules).where(eq(modules.id, id));
    const rest = await tx
      .select({ id: modules.id })
      .from(modules)
      .where(eq(modules.courseId, current.courseId))
      .orderBy(asc(modules.position));
    await writeModuleOrder(
      tx,
      current.courseId,
      rest.map((r) => r.id),
    );
    await unpublishIfEmpty(tx, current.courseId);
  });
  await afterWrite();
}

// ─── Lessons ────────────────────────────────────────────────────────────────

/** Appends a lesson; title and content fill both the Portuguese and the English columns. */
export async function createLesson(input: LessonCreateInput, viewer?: Viewer): Promise<Lesson> {
  const [locale, who] = await Promise.all([contentLocale(), resolveViewer(viewer)]);
  const lesson = await db.transaction(async (tx) => {
    const [mod] = await tx.select().from(modules).where(eq(modules.id, input.moduleId));
    if (!mod) throw notFound("Módulo");
    await assertGuestCanEdit(who, mod.courseId, tx);
    await lockAndBumpCourse(tx, mod.courseId);
    const [row] = await tx
      .select({ max: max(lessons.position) })
      .from(lessons)
      .where(eq(lessons.moduleId, mod.id));
    const [created] = await tx
      .insert(lessons)
      .values({
        moduleId: mod.id,
        courseId: mod.courseId,
        position: (row?.max ?? 0) + 1,
        title: input.title,
        titleEn: input.title,
        type: input.type,
        contentMd: input.contentMd,
        contentMdEn: input.contentMd,
        videoUrl: input.type === "video" ? input.videoUrl : null,
        durationMin: input.durationMin,
      })
      .returning();
    return created;
  });
  await afterWrite();
  void regenerateLessonSummary(lesson.id).catch(console.error);
  return localizeLesson(lesson, locale);
}

/**
 * Edits a lesson. Title/content go to the *_en columns when the content locale is English;
 * the AI summary only regenerates when the Portuguese source changed.
 */
export async function updateLesson(id: string, patch: LessonUpdateInput, viewer?: Viewer): Promise<Lesson> {
  const [locale, who] = await Promise.all([contentLocale(), resolveViewer(viewer)]);
  const en = locale === "en";
  let contentChanged = false;
  const lesson = await db.transaction(async (tx) => {
    const [current] = await tx.select().from(lessons).where(eq(lessons.id, id));
    if (!current) throw notFound("Aula");
    await assertGuestCanEdit(who, current.courseId, tx);
    await lockAndBumpCourse(tx, current.courseId);

    const type = patch.type ?? current.type;
    const videoUrl = type === "text" ? null : patch.videoUrl !== undefined ? patch.videoUrl : current.videoUrl;
    if (type === "video" && !videoUrl) {
      throw new AdminError("INVALID", "Aulas em vídeo precisam de um link do YouTube.");
    }

    const values: Partial<typeof lessons.$inferInsert> = { type, videoUrl };
    if (patch.title !== undefined) values[en ? "titleEn" : "title"] = patch.title;
    if (patch.contentMd !== undefined) values[en ? "contentMdEn" : "contentMd"] = patch.contentMd;
    if (patch.durationMin !== undefined) values.durationMin = patch.durationMin;
    contentChanged =
      !en &&
      ((patch.title !== undefined && patch.title !== current.title) ||
        (patch.contentMd !== undefined && patch.contentMd !== current.contentMd));
    await tx.update(lessons).set(values).where(eq(lessons.id, id));

    const targetModuleId = patch.moduleId ?? current.moduleId;
    if (targetModuleId !== current.moduleId || patch.position !== undefined) {
      const [target] = await tx.select().from(modules).where(eq(modules.id, targetModuleId));
      if (!target || target.courseId !== current.courseId) {
        throw new AdminError("INVALID", "O módulo de destino precisa ser do mesmo curso.");
      }
      const source = (await moduleLessonIds(tx, current.moduleId)).filter((x) => x !== id);
      const dest = targetModuleId === current.moduleId ? source : await moduleLessonIds(tx, targetModuleId);
      const destOrder = moveItem(dest, id, (patch.position ?? dest.length + 1) - 1);

      await parkLessons(tx, sql`${lessons.courseId} = ${current.courseId}`);
      if (targetModuleId !== current.moduleId) {
        await writeLessonOrder(tx, current.moduleId, source, current.courseId);
      }
      await writeLessonOrder(tx, targetModuleId, destOrder, current.courseId);
      await unparkRemaining(tx, current.courseId);
    }

    const [updated] = await tx.select().from(lessons).where(eq(lessons.id, id));
    return updated;
  });
  await afterWrite();
  if (contentChanged) void regenerateLessonSummary(lesson.id).catch(console.error);
  return localizeLesson(lesson, locale);
}

export async function deleteLesson(id: string, viewer?: Viewer): Promise<void> {
  const who = await resolveViewer(viewer);
  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(lessons).where(eq(lessons.id, id));
    if (!current) throw notFound("Aula");
    await assertGuestCanEdit(who, current.courseId, tx);
    await lockAndBumpCourse(tx, current.courseId);
    await tx.delete(lessons).where(eq(lessons.id, id));
    const rest = await moduleLessonIds(tx, current.moduleId);
    await parkLessons(tx, sql`${lessons.moduleId} = ${current.moduleId}`);
    await writeLessonOrder(tx, current.moduleId, rest, current.courseId);
    await unpublishIfEmpty(tx, current.courseId);
  });
  await afterWrite();
}

/**
 * Starts an (async) AI summary regeneration for one lesson. Forced: the admin
 * "Regenerate" action must rerun the LLM even when the stored summary is fresh
 * (regenerateLessonSummaryDetailed would otherwise skip an unchanged hash).
 */
export async function requestLessonSummary(id: string, viewer?: Viewer): Promise<void> {
  const who = await resolveViewer(viewer);
  const [row] = await db.select({ id: lessons.id, courseId: lessons.courseId }).from(lessons).where(eq(lessons.id, id));
  if (!row) throw notFound("Aula");
  // Guests can't spend LLM calls on lessons of courses they didn't create.
  await assertGuestCanEdit(who, row.courseId);
  void regenerateLessonSummaryDetailed(id, { force: true }).catch(console.error);
}

// ─── Reorder (whole curriculum) ─────────────────────────────────────────────

/**
 * Applies a full ordering: module order plus the lesson order of each module. Lessons may move
 * between modules of the same course. Must list every module and every lesson exactly once.
 */
export async function reorderCourse(courseId: string, input: ReorderInput, viewer?: Viewer): Promise<void> {
  const who = await resolveViewer(viewer);
  await db.transaction(async (tx) => {
    await assertGuestCanEdit(who, courseId, tx);
    await lockAndBumpCourse(tx, courseId);
    const [mods, less] = await Promise.all([
      tx.select({ id: modules.id }).from(modules).where(eq(modules.courseId, courseId)),
      tx.select({ id: lessons.id }).from(lessons).where(eq(lessons.courseId, courseId)),
    ]);

    const sameSet = (given: string[], actual: { id: string }[]) => {
      const ids = new Set(actual.map((x) => x.id));
      return given.length === ids.size && new Set(given).size === given.length && given.every((x) => ids.has(x));
    };
    const moduleIds = input.modules.map((m) => m.id);
    const lessonIds = input.modules.flatMap((m) => m.lessonIds);
    if (!sameSet(moduleIds, mods) || !sameSet(lessonIds, less)) {
      throw new AdminError("INVALID", "A ordenação precisa conter todos os módulos e aulas do curso, uma vez cada.");
    }

    await writeModuleOrder(tx, courseId, moduleIds);
    await parkLessons(tx, sql`${lessons.courseId} = ${courseId}`);
    for (const m of input.modules) await writeLessonOrder(tx, m.id, m.lessonIds, courseId);
  });
  await afterWrite();
}

// ─── Lookups used by pages ──────────────────────────────────────────────────

export async function listTrackOptions() {
  return db.select({ slug: tracks.slug, name: tracks.name }).from(tracks).orderBy(asc(tracks.position));
}
