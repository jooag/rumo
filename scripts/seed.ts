/**
 * Idempotent seed: wipes app data and recreates fictional users, catalog,
 * enrollments and progress. Usage: npm run db:seed (needs SEED_PASSWORD).
 *
 * Users are written straight to the DB with Better Auth's own password hasher
 * (scrypt via better-auth/crypto), so they can sign in normally. The auth
 * module can't be imported here because it is "server-only".
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/server/db/schema";
import type { SeedTrack } from "../src/server/db/seed-data/types";
import flowTrack from "../src/server/db/seed-data/flow";
import focusTrack from "../src/server/db/seed-data/focus";
import masteryTrack from "../src/server/db/seed-data/mastery";

const DAY = 86_400_000;
const HOUR = 3_600_000;
const MIN = 60_000;
const STUDENT_COUNT = 40;
const BATCH = 500;

// ─── Deterministic PRNG ─────────────────────────────────────────────────────
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261215);
const between = (min: number, max: number) => min + rand() * (max - min);
const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
const expo = (mean: number) => -Math.log(1 - rand()) * mean;
function weightedPick<T>(items: readonly T[], weights: readonly number[]): T {
  const total = weights.reduce((s, w) => s + w, 0);
  let r = rand() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

// ─── Fictional pt-BR names ──────────────────────────────────────────────────
const FIRST = [
  "Ana", "Beatriz", "Camila", "Daniela", "Eduarda", "Fernanda", "Gabriela", "Helena", "Isabela", "Júlia",
  "Larissa", "Mariana", "Natália", "Paula", "Rafaela", "Sofia", "Tatiane", "Valentina", "Yasmin", "Lívia",
  "André", "Bruno", "Carlos", "Diego", "Eduardo", "Felipe", "Gustavo", "Henrique", "Igor", "João",
  "Lucas", "Matheus", "Nicolas", "Otávio", "Pedro", "Rafael", "Samuel", "Thiago", "Vinícius", "Caio",
];
const LAST = [
  "Almeida", "Barbosa", "Cardoso", "Carvalho", "Costa", "Dias", "Ferreira", "Gomes", "Lima", "Martins",
  "Melo", "Moreira", "Nascimento", "Oliveira", "Pereira", "Ribeiro", "Rocha", "Santos", "Silva", "Souza",
  "Teixeira", "Vieira", "Araújo", "Castro", "Mendes", "Pinto", "Monteiro", "Freitas", "Correia", "Batista",
];
const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".");

// ─── Content loading ────────────────────────────────────────────────────────
// tsx CJS interop may double-wrap default exports.
const unwrap = (m: SeedTrack | { default: SeedTrack }): SeedTrack => ("courses" in m ? m : m.default);
const loadTracks = (): SeedTrack[] =>
  [flowTrack, focusTrack, masteryTrack].map(unwrap).sort((a, b) => a.position - b.position);

async function insertBatched<T extends Record<string, unknown>>(
  db: ReturnType<typeof drizzle>,
  table: Parameters<ReturnType<typeof drizzle>["insert"]>[0],
  rows: T[],
) {
  for (let i = 0; i < rows.length; i += BATCH) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await db.insert(table).values(rows.slice(i, i + BATCH) as any);
  }
}

// ─── Main ───────────────────────────────────────────────────────────────────
async function main() {
  const url = process.env.DATABASE_URL;
  const password = process.env.SEED_PASSWORD;
  if (!url) throw new Error("DATABASE_URL is not set");
  if (!password || password.length < 8) throw new Error("SEED_PASSWORD must be set (min 8 chars)");

  const client = postgres(url, { max: 4, onnotice: () => {} });
  const db = drizzle(client, { schema });
  const now = Date.now();

  try {
    const seedTracks = loadTracks();

    // 1. Wipe (idempotent).
    await db.execute(sql`
      TRUNCATE TABLE tutor_messages, certificates, lesson_progress, enrollments,
        lessons, modules, courses, tracks, verification, session, account, "user"
      RESTART IDENTITY CASCADE`);

    // 2. Users.
    const usedEmails = new Set<string>();
    type U = typeof schema.user.$inferInsert;
    const admin: U = {
      id: randomUUID(),
      name: "Admin BWG",
      email: "admin@exemplo.com",
      emailVerified: true,
      role: "admin",
      createdAt: new Date(now - 120 * DAY),
      updatedAt: new Date(now - 120 * DAY),
    };
    usedEmails.add(admin.email);
    const students: U[] = [];
    while (students.length < STUDENT_COUNT) {
      const name = `${pick(FIRST)} ${pick(LAST)}`;
      const email = `${slugify(name)}@exemplo.com`;
      if (usedEmails.has(email)) continue;
      usedEmails.add(email);
      const createdAt = new Date(now - between(5, 100) * DAY);
      students.push({ id: randomUUID(), name, email, emailVerified: true, role: "student", createdAt, updatedAt: createdAt });
    }
    const users = [admin, ...students];
    await insertBatched(db, schema.user, users);

    const hashes = await Promise.all(users.map(() => hashPassword(password)));
    await insertBatched(
      db,
      schema.account,
      users.map((u, i) => ({
        id: randomUUID(),
        accountId: u.id,
        providerId: "credential",
        userId: u.id,
        password: hashes[i],
        createdAt: u.createdAt,
        updatedAt: u.createdAt,
      })),
    );

    // 3. Catalog.
    type CourseInfo = { id: string; slug: string; title: string; trackPos: number; posInTrack: number; lessonIds: string[]; lessonTitles: string[] };
    const courseInfos: CourseInfo[] = [];
    let lessonCount = 0;
    for (const t of seedTracks) {
      const [track] = await db
        .insert(schema.tracks)
        .values({ slug: t.slug, name: t.name, tagline: t.tagline, description: t.description, position: t.position, color: t.slug })
        .returning({ id: schema.tracks.id });

      for (const [ci, c] of t.courses.entries()) {
        const createdAt = new Date(now - (110 - ci) * DAY);
        const [course] = await db
          .insert(schema.courses)
          .values({
            trackId: track.id,
            positionInTrack: ci + 1,
            slug: c.slug,
            title: c.title,
            summary: c.summary,
            descriptionMd: c.descriptionMd,
            level: c.level,
            status: "published",
            createdBy: admin.id,
            createdAt,
            updatedAt: createdAt,
          })
          .returning({ id: schema.courses.id });

        const info: CourseInfo = { id: course.id, slug: c.slug, title: c.title, trackPos: t.position, posInTrack: ci + 1, lessonIds: [], lessonTitles: [] };
        for (const [mi, m] of c.modules.entries()) {
          const [mod] = await db
            .insert(schema.modules)
            .values({ courseId: course.id, title: m.title, position: mi + 1 })
            .returning({ id: schema.modules.id });
          if (m.lessons.length === 0) continue;
          const rows = await db
            .insert(schema.lessons)
            .values(
              m.lessons.map((l, li) => ({
                moduleId: mod.id,
                courseId: course.id,
                position: li + 1,
                title: l.title,
                type: l.type,
                contentMd: l.contentMd,
                videoUrl: l.videoUrl,
                durationMin: l.durationMin,
              })),
            )
            .returning({ id: schema.lessons.id, position: schema.lessons.position, title: schema.lessons.title });
          rows.sort((a, b) => a.position - b.position);
          info.lessonIds.push(...rows.map((r) => r.id));
          info.lessonTitles.push(...rows.map((r) => r.title));
          lessonCount += rows.length;
        }
        courseInfos.push(info);
      }
    }

    // 4. "Abandonment hotspots": in every 3rd course one mid-course lesson
    //    has a much lower completion rate.
    const hotspot = new Map<string, number>(); // courseId -> lesson index
    courseInfos.forEach((c, i) => {
      if (i % 3 === 1 && c.lessonIds.length >= 4) {
        hotspot.set(c.id, Math.floor(c.lessonIds.length * between(0.35, 0.6)));
      }
    });

    // 5. Enrollments + progress.
    const enrollments: (typeof schema.enrollments.$inferInsert)[] = [];
    const progress: (typeof schema.lessonProgress.$inferInsert)[] = [];
    const certificates: (typeof schema.certificates.$inferInsert)[] = [];
    const courseWeights = courseInfos.map((c) => (1 / c.posInTrack) * (c.trackPos === 1 ? 1.4 : c.trackPos === 2 ? 1 : 0.7));
    const stuck = new Map<string, number>(); // `${courseId}:${idx}` -> count inactive > 14d

    for (const s of students) {
      const k = Math.min(courseInfos.length, weightedPick([0, 1, 2, 3, 4, 5], [1, 4, 5, 4, 2, 1]));
      const chosen = new Set<CourseInfo>();
      while (chosen.size < k) chosen.add(weightedPick(courseInfos, courseWeights));
      const engagement = between(0.72, 0.97);
      const userCreated = (s.createdAt as Date).getTime();

      for (const c of chosen) {
        if (c.lessonIds.length === 0) continue;
        // Skewed toward recent dates (growth), never before signup.
        const enrolledAt = Math.max(userCreated + HOUR, now - 90 * DAY * (1 - Math.sqrt(rand())));
        const enrollmentId = randomUUID();
        let t = enrolledAt + between(5 * MIN, 8 * HOUR);
        let completedAll = false;
        let lastCompletedAt = 0;

        for (let i = 0; i < c.lessonIds.length; i++) {
          if (t > now) break; // still progressing; nothing yet
          const startedAt = t;
          const completedAt = startedAt + between(8 * MIN, 1.5 * DAY);
          const pContinue = hotspot.get(c.id) === i ? 0.3 : i === 0 ? 0.95 : engagement;
          const completes = rand() < pContinue && completedAt <= now;

          if (completes) {
            progress.push({
              userId: s.id,
              lessonId: c.lessonIds[i],
              courseId: c.id,
              status: "completed",
              startedAt: new Date(startedAt),
              completedAt: new Date(completedAt),
              lastSeenAt: new Date(completedAt),
            });
            lastCompletedAt = completedAt;
            if (i === c.lessonIds.length - 1) completedAll = true;
            t = completedAt + expo(1.2 * DAY);
          } else {
            const lastSeen = Math.min(now, startedAt + between(2 * MIN, 1 * DAY));
            progress.push({
              userId: s.id,
              lessonId: c.lessonIds[i],
              courseId: c.id,
              status: "started",
              startedAt: new Date(startedAt),
              completedAt: null,
              lastSeenAt: new Date(lastSeen),
            });
            if (now - lastSeen > 14 * DAY) {
              const key = `${c.id}:${i}`;
              stuck.set(key, (stuck.get(key) ?? 0) + 1);
            }
            break;
          }
        }

        const completedAt = completedAll ? new Date(lastCompletedAt) : null;
        enrollments.push({ id: enrollmentId, userId: s.id, courseId: c.id, enrolledAt: new Date(enrolledAt), completedAt });
        if (completedAt) {
          const code = `BWG-${Math.floor(rand() * 36 ** 4).toString(36).padStart(4, "0")}-${Math.floor(rand() * 36 ** 4).toString(36).padStart(4, "0")}`.toUpperCase();
          certificates.push({ id: randomUUID(), enrollmentId, code, issuedAt: completedAt });
        }
      }
    }

    await insertBatched(db, schema.enrollments, enrollments);
    await insertBatched(db, schema.lessonProgress, progress);
    await insertBatched(db, schema.certificates, certificates);

    // 6. Summary.
    const completed = enrollments.filter((e) => e.completedAt).length;
    console.log("✔ seed complete");
    console.log(`  users:        ${users.length} (1 admin: ${admin.email}, ${students.length} students)`);
    console.log(`  tracks:       ${seedTracks.length}, courses: ${courseInfos.length}, lessons: ${lessonCount}`);
    console.log(`  enrollments:  ${enrollments.length} (${completed} completed)`);
    console.log(`  progress:     ${progress.length} rows (${progress.filter((p) => p.status === "completed").length} completed)`);
    console.log(`  certificates: ${certificates.length}`);
    const top = [...stuck.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (top.length) {
      console.log("  most abandoned lessons (students stuck, inactive > 14d):");
      for (const [key, n] of top) {
        const [courseId, idx] = key.split(":");
        const c = courseInfos.find((x) => x.id === courseId)!;
        const flag = hotspot.get(courseId) === Number(idx) ? " [hotspot]" : "";
        console.log(`    ${n} × ${c.slug} → #${Number(idx) + 1} "${c.lessonTitles[Number(idx)]}"${flag}`);
      }
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("✖ seed failed:", err);
  process.exit(1);
});
