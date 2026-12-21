/**
 * npm run ai:summaries [-- --force] [-- --dry-run]
 *
 * Generates lessons.ai_summary with TUTOR_ROUTER_MODEL for every lesson whose
 * sha256(title + content) differs from ai_summary_source_hash, writes them to
 * the DB, and refreshes the committed fixture
 * src/server/db/seed-data/summaries.json (key: "<course slug>/<module position>/<lesson position>")
 * so a fresh `npm run db:seed` loads them without spending tokens.
 *
 * Free tier friendly: one request at a time, ≥ 5 s apart, exponential backoff on 429.
 */
import "dotenv/config";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { reexecWithReactServer } from "./lib/server-runtime";

const FIXTURE = path.join(process.cwd(), "src/server/db/seed-data/summaries.json");
const MIN_GAP_MS = 5_000;
const MAX_ATTEMPTS = 5;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function is429(err: unknown): boolean {
  const e = err as { statusCode?: number; lastError?: { statusCode?: number }; message?: string };
  return e?.statusCode === 429 || e?.lastError?.statusCode === 429 || /429|quota|RESOURCE_EXHAUSTED/i.test(e?.message ?? "");
}

/** Errors that retrying will not fix (prepaid credits depleted, key without permission). */
function isFatal(err: unknown): boolean {
  const e = err as { statusCode?: number; message?: string };
  return e?.statusCode === 401 || e?.statusCode === 403 || /credits are depleted|billing|API key not valid|PERMISSION_DENIED/i.test(e?.message ?? "");
}

async function main() {
  if (reexecWithReactServer()) return;

  const force = process.argv.includes("--force");
  const dryRun = process.argv.includes("--dry-run");

  const { asc, eq } = await import("drizzle-orm");
  const { db } = await import("../src/server/db");
  const { courses, lessons, modules } = await import("../src/server/db/schema");
  const { regenerateLessonSummaryDetailed } = await import("../src/server/ai/summaries");
  const { lessonSourceHash, summaryFixtureKey } = await import("../src/server/ai/summary-hash");
  const { closeRedis } = await import("../src/server/cache/redis");
  type SummaryFixture = import("../src/server/ai/summary-hash").SummaryFixture;

  const rows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      contentMd: lessons.contentMd,
      lessonPos: lessons.position,
      modulePos: modules.position,
      slug: courses.slug,
      hash: lessons.aiSummarySourceHash,
      summary: lessons.aiSummary,
      model: lessons.aiSummaryModel,
      at: lessons.aiSummaryAt,
    })
    .from(lessons)
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
    .innerJoin(courses, eq(courses.id, lessons.courseId))
    .orderBy(asc(courses.slug), asc(modules.position), asc(lessons.position));

  let fixture: SummaryFixture = {};
  try {
    fixture = JSON.parse(await readFile(FIXTURE, "utf8")) as SummaryFixture;
  } catch {
    /* first run */
  }

  const stale = rows.filter((r) => force || !r.summary || r.hash !== lessonSourceHash(r.title, r.contentMd));
  console.log(`${rows.length} lessons, ${stale.length} need a summary${dryRun ? " (dry run)" : ""}`);

  let generated = 0;
  let failed = 0;
  let lastCall = 0;
  let fatal = false;
  for (const [i, r] of stale.entries()) {
    if (fatal) break;
    if (dryRun) {
      console.log(`  would generate: ${r.slug} — ${r.title}`);
      continue;
    }
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const wait = lastCall + MIN_GAP_MS - Date.now();
      if (wait > 0) await sleep(wait);
      lastCall = Date.now();
      try {
        const res = await regenerateLessonSummaryDetailed(r.id, { force });
        if (res.result === "generated") {
          generated++;
          Object.assign(r, { summary: res.summary, hash: res.hash, model: res.model, at: res.at });
          console.log(`  [${i + 1}/${stale.length}] ✔ ${r.slug} — ${r.title}`);
        } else {
          console.log(`  [${i + 1}/${stale.length}] – ${res.result}: ${r.title}`);
        }
        break;
      } catch (err) {
        if (is429(err) && attempt < MAX_ATTEMPTS) {
          const backoff = 15_000 * 2 ** (attempt - 1);
          console.warn(`  429 from Gemini, retrying in ${backoff / 1000}s…`);
          await sleep(backoff);
          continue;
        }
        failed++;
        if (isFatal(err)) {
          console.error(`  ✖ ${(err as Error).message.slice(0, 160)}\n  stopping: the API key cannot be used (billing/permission).`);
          fatal = true;
          break;
        }
        console.error(`  [${i + 1}/${stale.length}] ✖ ${r.title}: ${(err as Error).message}`);
        break;
      }
    }
  }

  // Rebuild the fixture from the DB state (only summaries whose hash still matches).
  const next: SummaryFixture = {};
  for (const r of rows) {
    const hash = lessonSourceHash(r.title, r.contentMd);
    const key = summaryFixtureKey(r.slug, r.modulePos, r.lessonPos);
    if (r.summary && r.hash === hash) {
      next[key] = {
        title: r.title,
        hash,
        summary: r.summary,
        model: r.model ?? "unknown",
        generatedAt: (r.at instanceof Date ? r.at : new Date(r.at ?? Date.now())).toISOString(),
      };
    } else if (fixture[key]?.hash === hash) {
      next[key] = fixture[key];
    }
  }
  if (!dryRun) {
    await writeFile(FIXTURE, `${JSON.stringify(next, null, 2)}\n`);
    console.log(`fixture: ${Object.keys(next).length} summaries → ${path.relative(process.cwd(), FIXTURE)}`);
  }
  console.log(`done: ${generated} generated, ${failed} failed`);
  await closeRedis();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
