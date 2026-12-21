/**
 * Fills the English columns of an existing database from the committed overlay
 * (src/server/db/seed-data/en) WITHOUT reseeding: users, progress and admin
 * edits are kept. Run on every deploy (scripts/deploy.sh); idempotent.
 *
 * Rows are matched by track slug, course slug, module position and lesson
 * position, and a lesson/module is only updated while its Portuguese title is
 * still the seed's (an admin-edited row keeps whatever it has).
 * Usage: npm run db:translations
 */
import "dotenv/config";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/server/db/schema";
import { enCourses, enTracks } from "../src/server/db/seed-data/en";
import flowTrack from "../src/server/db/seed-data/flow";
import focusTrack from "../src/server/db/seed-data/focus";
import masteryTrack from "../src/server/db/seed-data/mastery";
import type { SeedTrack } from "../src/server/db/seed-data/types";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { summaryFixtureKey, type SummaryFixture } from "../src/server/ai/summary-hash";

const readJson = <T>(file: string, fallback: T): T => {
  const p = join(process.cwd(), "src/server/db/seed-data", file);
  return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as T) : fallback;
};

const unwrap = (m: SeedTrack | { default: SeedTrack }): SeedTrack => ("courses" in m ? m : m.default);

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = postgres(url, { max: 2, onnotice: () => {} });
  const db = drizzle(client, { schema });
  const stats = { tracks: 0, courses: 0, modules: 0, lessons: 0, summaries: 0, skipped: 0 };
  const summaries = readJson<SummaryFixture>("summaries.json", {});
  const summariesEn = readJson<Record<string, { summary: string }>>("summaries.en.json", {});

  try {
    for (const t of enTracks) {
      const r = await db
        .update(schema.tracks)
        .set({ taglineEn: t.tagline, descriptionEn: t.description })
        .where(eq(schema.tracks.slug, t.slug))
        .returning({ id: schema.tracks.id });
      stats.tracks += r.length;
    }

    const ptCourses = [flowTrack, focusTrack, masteryTrack].map(unwrap).flatMap((t) => t.courses);
    for (const en of enCourses) {
      const pt = ptCourses.find((c) => c.slug === en.slug);
      const [course] = await db.select({ id: schema.courses.id }).from(schema.courses).where(eq(schema.courses.slug, en.slug));
      if (!pt || !course) {
        stats.skipped++;
        continue;
      }
      await db
        .update(schema.courses)
        .set({ titleEn: en.title, summaryEn: en.summary, descriptionMdEn: en.descriptionMd, starterQuestionsEn: en.starterQuestions })
        .where(eq(schema.courses.id, course.id));
      stats.courses++;

      for (const [mi, m] of en.modules.entries()) {
        const [mod] = await db
          .select({ id: schema.modules.id, title: schema.modules.title })
          .from(schema.modules)
          .where(and(eq(schema.modules.courseId, course.id), eq(schema.modules.position, mi + 1)));
        if (!mod || mod.title !== pt.modules[mi]?.title) {
          stats.skipped++;
          continue;
        }
        await db.update(schema.modules).set({ titleEn: m.title }).where(eq(schema.modules.id, mod.id));
        stats.modules++;

        for (const [li, l] of m.lessons.entries()) {
          const r = await db
            .update(schema.lessons)
            .set({ titleEn: l.title, contentMdEn: l.contentMd })
            .where(
              and(
                eq(schema.lessons.moduleId, mod.id),
                eq(schema.lessons.position, li + 1),
                eq(schema.lessons.title, pt.modules[mi].lessons[li].title),
              ),
            )
            .returning({ id: schema.lessons.id });
          if (r.length) stats.lessons++;
          else stats.skipped++;
          // English summary only while the stored pt summary is still the fixture's
          // (a regenerated summary keeps falling back to its pt text).
          const key = summaryFixtureKey(en.slug, mi + 1, li + 1);
          const fx = summaries[key];
          const enSummary = summariesEn[key]?.summary;
          if (r.length && fx && enSummary) {
            const s = await db
              .update(schema.lessons)
              .set({ aiSummaryEn: enSummary })
              .where(and(eq(schema.lessons.id, r[0].id), eq(schema.lessons.aiSummarySourceHash, fx.hash)))
              .returning({ id: schema.lessons.id });
            stats.summaries += s.length;
          }
        }
      }
    }
    console.log(
      `✔ translations applied: ${stats.tracks} tracks, ${stats.courses} courses, ${stats.modules} modules, ${stats.lessons} lessons, ${stats.summaries} summaries (${stats.skipped} skipped)`,
    );
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("✖ translations failed:", err);
  process.exit(1);
});
