import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, asc, eq, inArray, lt, sql } from "drizzle-orm";
import type { Locale } from "@/i18n/config";
import { db } from "@/server/db";
import * as schema from "@/server/db/schema";

/**
 * One-click demo access (no shared credentials): every click on "Explore as
 * student/admin" creates a fresh, isolated guest account that is deleted
 * GUEST_TTL_HOURS later. Guests never see each other's data:
 * - student guests get their own enrollments/progress/tutor history (copied
 *   from a template so every screen has something to show);
 * - admin guests see the real catalog and dashboard (guests excluded), may only
 *   edit courses they created and can't publish (src/server/services/admin-courses.ts).
 */
export const GUEST_TTL_HOURS = 24;
export type GuestRole = "student" | "admin";

const DAY = 86_400_000;
const HOUR = 3_600_000;

/** Deletes expired guests. Courses they created go first (courses.created_by is ON DELETE SET NULL). */
export async function cleanupExpiredGuests(now = Date.now()): Promise<number> {
  const cutoff = new Date(now - GUEST_TTL_HOURS * HOUR);
  const expired = db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(and(eq(schema.user.isGuest, true), lt(schema.user.createdAt, cutoff)));
  await db.delete(schema.courses).where(inArray(schema.courses.createdBy, expired));
  const deleted = await db
    .delete(schema.user)
    .where(and(eq(schema.user.isGuest, true), lt(schema.user.createdAt, cutoff)))
    .returning({ id: schema.user.id });
  return deleted.length;
}

export type CreatedGuest = { email: string; password: string; role: GuestRole };

export async function createGuest(role: GuestRole, locale: Locale): Promise<CreatedGuest> {
  await cleanupExpiredGuests();

  const id = randomUUID();
  const email = `guest-${randomBytes(5).toString("hex")}@demo.rumo`;
  // Random, never shown or stored in clear: the endpoint signs the visitor in directly.
  const password = randomBytes(24).toString("base64url");
  const name =
    locale === "en"
      ? role === "admin" ? "Guest Admin" : "Guest Student"
      : role === "admin" ? "Admin visitante" : "Aluno visitante";
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx.insert(schema.user).values({ id, name, email, emailVerified: true, role, isGuest: true, createdAt: now, updatedAt: now });
    await tx.insert(schema.account).values({
      id: randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password: await hashPassword(password),
      createdAt: now,
      updatedAt: now,
    });
    if (role === "student") await seedGuestProgress(tx, id, now.getTime());
  });

  return { email, password, role };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Template journey, relative to now: first published course finished (with a
 * certificate), the second one halfway with a lesson in progress (the
 * "continue" card), and the first course of the next track just started. Completions fall on consecutive
 * days, so the streak and weekly activity are non-empty.
 */
async function seedGuestProgress(tx: Tx, userId: string, now: number) {
  const all = await tx
    .select({ id: schema.courses.id, trackId: schema.courses.trackId })
    .from(schema.courses)
    .innerJoin(schema.tracks, eq(schema.tracks.id, schema.courses.trackId))
    .where(eq(schema.courses.status, "published"))
    .orderBy(asc(schema.tracks.position), asc(schema.courses.positionInTrack));
  if (all.length === 0) return;
  // First two courses of the first track, then the first course of the next track
  // (so progress shows up in two tracks).
  const nextTrack = all.find((c) => c.trackId !== all[0].trackId);
  const published = [...all.slice(0, 2), ...(nextTrack ? [nextTrack] : all.slice(2, 3))].filter(
    (c, i, xs) => xs.findIndex((x) => x.id === c.id) === i,
  );

  const lessonsOf = async (courseId: string) =>
    (
      await tx
        .select({ id: schema.lessons.id })
        .from(schema.lessons)
        .innerJoin(schema.modules, eq(schema.modules.id, schema.lessons.moduleId))
        .where(eq(schema.lessons.courseId, courseId))
        .orderBy(asc(schema.modules.position), asc(schema.lessons.position))
    ).map((r) => r.id);

  // Spread completions over the last `days` days, ending `endDaysAgo` days ago.
  const plan: { courseId: string; done: number; started: boolean; fromDaysAgo: number; toDaysAgo: number }[] = [];
  const [first, second, third] = published;
  const firstLessons = await lessonsOf(first.id);
  plan.push({ courseId: first.id, done: firstLessons.length, started: false, fromDaysAgo: 16, toDaysAgo: 7 });
  if (second) {
    const n = (await lessonsOf(second.id)).length;
    plan.push({ courseId: second.id, done: Math.max(1, Math.floor(n / 2)), started: true, fromDaysAgo: 6, toDaysAgo: 1 });
  }
  if (third) plan.push({ courseId: third.id, done: 1, started: false, fromDaysAgo: 0.2, toDaysAgo: 0.1 });

  for (const p of plan) {
    const ids = p.courseId === first.id ? firstLessons : await lessonsOf(p.courseId);
    if (ids.length === 0) continue;
    const enrolledAt = new Date(now - p.fromDaysAgo * DAY - 2 * HOUR);
    const step = p.done > 1 ? ((p.fromDaysAgo - p.toDaysAgo) * DAY) / (p.done - 1) : 0;
    const rows: schema.NewLessonProgress[] = [];
    for (let i = 0; i < p.done && i < ids.length; i++) {
      const completedAt = new Date(now - p.fromDaysAgo * DAY + i * step);
      rows.push({
        userId,
        lessonId: ids[i],
        courseId: p.courseId,
        status: "completed",
        startedAt: new Date(completedAt.getTime() - 25 * 60_000),
        completedAt,
        lastSeenAt: completedAt,
      });
    }
    if (p.started && p.done < ids.length) {
      const seen = new Date(now - 3 * HOUR);
      rows.push({ userId, lessonId: ids[p.done], courseId: p.courseId, status: "started", startedAt: seen, completedAt: null, lastSeenAt: seen });
    }
    const finished = p.done >= ids.length;
    const enrollmentId = randomUUID();
    const completedAt = finished ? rows[rows.length - 1].completedAt! : null;
    await tx.insert(schema.enrollments).values({ id: enrollmentId, userId, courseId: p.courseId, enrolledAt, completedAt });
    if (rows.length) await tx.insert(schema.lessonProgress).values(rows);
    if (finished && completedAt) {
      const code = `RUMO-${randomBytes(4).toString("hex").slice(0, 4)}-${randomBytes(4).toString("hex").slice(0, 4)}`.toUpperCase();
      await tx.insert(schema.certificates).values({ id: randomUUID(), enrollmentId, code, issuedAt: completedAt });
    }
  }
}

/** Number of live guests (for logs/tests). */
export async function countGuests(): Promise<number> {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.user).where(eq(schema.user.isGuest, true));
  return row?.n ?? 0;
}
