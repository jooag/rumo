/**
 * npm run tutor:eval [-- --cases <file>] [--tier full|routed|both] [--out <file>] [--gap-ms <n>]
 *
 * Tutor eval (SPEC M4): runs the real pipeline — chooseTier → (router call) →
 * streamed answer call → grounding check / refusal policy — with the real
 * Gemini models from env, throttled to respect the quota, and reports:
 *
 *   - router recall (expected lesson among the routed ids, routed tier only)
 *   - citation accuracy (expected lesson among the cited lessons of kept answers)
 *   - grounding pass rate (how many kept citations survived the verbatim check)
 *   - refusal accuracy (in-scope questions wrongly refused; out-of-scope
 *     questions correctly refused, with no citations)
 *
 * Not run in CI (uses the paid/free Gemini quota); run manually.
 * Throttling: ≥ GAP_MS between model calls (default 1500 ms), exponential
 * backoff on 429. Run with `--dry-run` to validate the cases file only.
 */
import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { reexecWithReactServer } from "./lib/server-runtime";

const CASES_FILE = path.join(process.cwd(), "scripts/tutor-eval-cases.json");
const DEFAULT_OUT = path.join(process.cwd(), "docs", "tutor-eval.md");
const DRY_RUN = process.argv.includes("--dry-run");

function argValue(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const TIER_ARG = argValue("--tier") ?? "both";
const GAP_MS = Number(argValue("--gap-ms") ?? 1500);
const OUT_FILE = argValue("--out") ?? DEFAULT_OUT;

type Tier = "full" | "routed";
const TIERS: Tier[] = TIER_ARG === "both" ? ["full", "routed"] : [TIER_ARG as Tier];

type EvalCase =
  | { kind: "in-scope"; question: string; expected_lesson_id: string }
  | { kind: "out-of-scope"; question: string };

type CasesFile = {
  version: number;
  note?: string;
  courses: Array<{ slug: string; cases: EvalCase[] }>;
};

type CaseResult = {
  course: string;
  tier: Tier;
  question: string;
  kind: "in-scope" | "out-of-scope";
  expectedLessonId?: string;
  routedIds: string[] | null;
  routedLessonRecall: boolean | null;
  sentLessonIds: string[];
  refused: boolean;
  refusalReason: string | null;
  citedLessonIds: string[];
  citationCorrect: boolean | null;
  modelCitations: number;
  keptCitations: number;
  droppedCitations: number;
  answerCallSkipped: boolean;
  error: string | null;
  sample: string;
  usage: { inputTokens: number; outputTokens: number };
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function is429(err: unknown): boolean {
  const e = err as { statusCode?: number; lastError?: { statusCode?: number }; message?: string };
  return e?.statusCode === 429 || e?.lastError?.statusCode === 429 || /429|RESOURCE_EXHAUSTED/i.test(e?.message ?? "");
}

function isFatal(err: unknown): boolean {
  const e = err as { statusCode?: number; message?: string };
  return e?.statusCode === 401 || e?.statusCode === 403 || /credits are depleted|billing|API key not valid|PERMISSION_DENIED/i.test(e?.message ?? "");
}

function pct(n: number, d: number): string {
  return d === 0 ? "n/a" : `${Math.round((n / d) * 1000) / 10}%`;
}

async function main() {
  if (reexecWithReactServer()) return;

  const casesFile: CasesFile = JSON.parse(await readFile(argValue("--cases") ?? CASES_FILE, "utf8"));
  if (casesFile.version !== 1) throw new Error("unsupported cases file version");

  const { db } = await import("../src/server/db");
  const { courses } = await import("../src/server/db/schema");
  const { eq } = await import("drizzle-orm");
  const { loadScopeLessons } = await import("../src/server/ai/context");
  const { runGroundedAnswer } = await import("../src/server/ai/tutor");
  const { isAiConfigured, modelNames } = await import("../src/server/ai/provider");
  const { REFUSAL_MESSAGE } = await import("../src/server/ai/prompts");
  const { closeRedis } = await import("../src/server/cache/redis");

  if (!isAiConfigured()) throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not set");

  // ── Load courses + scopes ────────────────────────────────────────────────
  const results: CaseResult[] = [];
  let modelCalls = 0;
  let lastCall = 0;
  let fatal = false;

  const beforeModelCall = async () => {
    if (fatal) throw new Error("fatal: key unusable");
    const wait = lastCall + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastCall = Date.now();
    modelCalls++;
  };

  for (const courseBlock of casesFile.courses) {
    const [course] = await db
      .select({ id: courses.id, title: courses.title })
      .from(courses)
      .where(eq(courses.slug, courseBlock.slug))
      .limit(1);
    if (!course) throw new Error(`unknown course slug: ${courseBlock.slug}`);
    const scope = await loadScopeLessons([course.id]);
    const byId = new Map(scope.map((l) => [l.id, { title: l.title, moduleTitle: l.moduleTitle }]));
    console.log(`\n== ${courseBlock.slug} (${course.title}) — ${scope.length} lessons`);

    for (const evalCase of courseBlock.cases) {
      for (const tier of TIERS) {
        if (fatal) break;
        if (DRY_RUN) {
          if (tier !== TIERS[0]) continue;
          if (evalCase.kind === "in-scope" && !byId.has(evalCase.expected_lesson_id)) {
            throw new Error(`expected lesson ${evalCase.expected_lesson_id} not in scope of ${courseBlock.slug}`);
          }
          console.log(`  [dry-run] ${evalCase.kind}: ${evalCase.question}`);
          continue;
        }

        process.stdout.write(`  [${tier}] ${evalCase.question.slice(0, 64)} … `);
        const attempt = async (): Promise<CaseResult | null> => {
          try {
            const run = await runGroundedAnswer({
              courseTitle: course.title,
              scope,
              question: evalCase.question,
              forceTier: tier,
              beforeModelCall,
            });
            const base: CaseResult = {
              course: courseBlock.slug,
              tier,
              question: evalCase.question,
              kind: evalCase.kind,
              expectedLessonId: evalCase.kind === "in-scope" ? evalCase.expected_lesson_id : undefined,
              routedIds: run.routedIds,
              routedLessonRecall:
                evalCase.kind === "in-scope" && tier === "routed" && run.routedIds
                  ? run.routedIds.includes(evalCase.expected_lesson_id)
                  : null,
              sentLessonIds: run.sentLessonIds,
              refused: run.grounded.refused,
              refusalReason: run.grounded.refusalReason,
              citedLessonIds: run.grounded.citations.map((c) => c.lesson_id),
              citationCorrect:
                evalCase.kind === "in-scope"
                  ? run.grounded.citations.some((c) => c.lesson_id === evalCase.expected_lesson_id)
                  : null,
              modelCitations: run.model?.citations.length ?? 0,
              keptCitations: run.grounded.citations.length,
              droppedCitations: run.grounded.check.dropped.length,
              answerCallSkipped: run.answerCallSkipped,
              error: null,
              sample: run.grounded.answer.slice(0, 200),
              usage: run.usage,
            };
            return base;
          } catch (err) {
            const message = (err as Error)?.message ?? String(err);
            if (isFatal(err)) {
              console.error(`\n    FATAL: ${message.slice(0, 160)} — stopping (the API key cannot be used).`);
              fatal = true;
              return null;
            }
            if (is429(err)) throw err; // handled by the retry loop below
            console.error(`\n    ✖ ${message.slice(0, 160)}`);
            const base: CaseResult = {
              course: courseBlock.slug,
              tier,
              question: evalCase.question,
              kind: evalCase.kind,
              expectedLessonId: evalCase.kind === "in-scope" ? evalCase.expected_lesson_id : undefined,
              routedIds: null,
              routedLessonRecall: null,
              sentLessonIds: [],
              refused: false,
              refusalReason: null,
              citedLessonIds: [],
              citationCorrect: null,
              modelCitations: 0,
              keptCitations: 0,
              droppedCitations: 0,
              answerCallSkipped: false,
              error: message.slice(0, 160),
              sample: "",
              usage: { inputTokens: 0, outputTokens: 0 },
            };
            return base;
          }
        };

        // 429 → exponential backoff, up to 4 attempts (does not count the failed call).
        let result: CaseResult | null = null;
        for (let tries = 1; tries <= 4; tries++) {
          try {
            result = await attempt();
            break;
          } catch (err) {
            if (!is429(err) || tries === 4) {
              result = {
                course: courseBlock.slug,
                tier,
                question: evalCase.question,
                kind: evalCase.kind,
                expectedLessonId: evalCase.kind === "in-scope" ? evalCase.expected_lesson_id : undefined,
                routedIds: null,
                routedLessonRecall: null,
                sentLessonIds: [],
                refused: false,
                refusalReason: null,
                citedLessonIds: [],
                citationCorrect: null,
                modelCitations: 0,
                keptCitations: 0,
                droppedCitations: 0,
                answerCallSkipped: false,
                error: `429 after ${tries} attempts`,
                sample: "",
                usage: { inputTokens: 0, outputTokens: 0 },
              };
              break;
            }
            const backoff = 20_000 * 2 ** (tries - 1);
            console.error(`\n    429 from Gemini, retrying in ${backoff / 1000}s…`);
            await sleep(backoff);
          }
        }
        if (result) {
          results.push(result);
          const tag =
            evalCase.kind === "out-of-scope"
              ? result.refused
                ? "refused ✔"
                : `ANSWERED ✖${result.citedLessonIds.length ? " (with citations!)" : ""}`
              : result.refused
                ? `WRONGLY REFUSED (${result.refusalReason})`
                : result.citationCorrect
                  ? "cited ✔"
                  : "answered, wrong citation";
          console.log(tag);
        }
      }
    }
  }

  if (DRY_RUN) {
    console.log("dry run ok");
    return;
  }

  // ── Aggregate per tier ────────────────────────────────────────────────────
  const date = new Date().toISOString().slice(0, 10);
  const lines: string[] = [];
  lines.push("# Tutor eval");
  lines.push("");
  lines.push(`Run: ${new Date().toISOString()} · models: answer \`${modelNames.tutor}\`, router \`${modelNames.router}\` · ${modelCalls} model calls`);
  lines.push("");
  lines.push(
    "The eval runs the real pipeline (tier choice → router call when routed → streamed answer call → server-side grounding check and refusal policy) " +
      "with the cases in [`scripts/tutor-eval-cases.json`](../scripts/tutor-eval-cases.json): in-scope questions must cite the expected seeded lesson, " +
      "out-of-scope questions must produce the fixed refusal with no citations. Not run in CI (it spends the Gemini quota); rerun manually with `npm run tutor:eval`.",
  );
  lines.push("");

  for (const tier of TIERS) {
    const rows = results.filter((r) => r.tier === tier);
    if (rows.length === 0) continue;
    const inScope = rows.filter((r) => r.kind === "in-scope");
    const outScope = rows.filter((r) => r.kind === "out-of-scope");
    const routedRecall = tier === "routed" ? inScope.filter((r) => r.routedLessonRecall).length : null;
    const answered = inScope.filter((r) => !r.refused);
    const correctlyAnswered = answered.filter((r) => r.citationCorrect);
    const keptCitations = answered.reduce((a, r) => a + r.keptCitations, 0);
    const modelCitations = answered.reduce((a, r) => a + r.modelCitations, 0);
    const refusalOk = outScope.filter((r) => r.refused && r.citedLessonIds.length === 0).length;
    const errors = rows.filter((r) => r.error).length;
    const inputTokens = rows.reduce((a, r) => a + r.usage.inputTokens, 0);
    const outputTokens = rows.reduce((a, r) => a + r.usage.outputTokens, 0);

    lines.push(`## Tier: ${tier === "full" ? "full-context" : "routed (router + answer)"} (${rows.length} cases)`);
    lines.push("");
    lines.push("| Metric | Result |");
    lines.push("|---|---|");
    if (routedRecall !== null) {
      lines.push(`| Router recall (expected lesson routed) | ${routedRecall}/${inScope.length} (${pct(routedRecall, inScope.length)}) |`);
    }
    lines.push(`| Answered (not refused) | ${answered.length}/${inScope.length} (${pct(answered.length, inScope.length)}) |`);
    lines.push(`| Citation accuracy (expected lesson cited) | ${correctlyAnswered.length}/${inScope.length} (${pct(correctlyAnswered.length, inScope.length)}) |`);
    lines.push(
      `| Grounding pass rate (citations kept by the verbatim check) | ${keptCitations}/${modelCitations} (${pct(keptCitations, modelCitations)}) |`,
    );
    lines.push(`| Refusal accuracy (out-of-scope → refusal, no citations) | ${refusalOk}/${outScope.length} (${pct(refusalOk, outScope.length)}) |`);
    lines.push(`| Errors (model/transport) | ${errors}/${rows.length} |`);
    lines.push(`| Tokens (in / out) | ${inputTokens.toLocaleString("en-US")} / ${outputTokens.toLocaleString("en-US")} |`);
    lines.push("");

    const failures = rows.filter(
      (r) =>
        r.error ||
        (r.kind === "in-scope" && (r.refused || !r.citationCorrect)) ||
        (r.kind === "out-of-scope" && (!r.refused || r.citedLessonIds.length > 0)),
    );
    if (failures.length === 0) {
      lines.push("No failures in this tier.");
    } else {
      lines.push("**Failures:**");
      lines.push("");
      for (const f of failures) {
        const why = f.error
          ? `error: ${f.error}`
          : f.kind === "in-scope"
            ? f.refused
              ? `refused (${f.refusalReason})`
              : `cited ${f.citedLessonIds.join(", ")} instead of ${f.expectedLessonId}`
            : `answered instead of refusing: “${f.sample.slice(0, 80)}…”`;
        lines.push(`- \`${f.course}\` · ${f.question} — ${why}`);
      }
    }
    lines.push("");
  }

  // A couple of sample answers, one per kind.
  const sampleIn = results.find((r) => r.kind === "in-scope" && !r.refused && r.citationCorrect);
  const sampleOut = results.find((r) => r.kind === "out-of-scope" && r.refused);
  lines.push("## Samples");
  lines.push("");
  if (sampleIn) {
    lines.push(`**In-scope** (${sampleIn.course}, ${sampleIn.tier}-context): “${sampleIn.question}”`);
    lines.push("");
    lines.push(`> ${sampleIn.sample.replace(/\n/g, "\n> ")}`);
    lines.push("");
    lines.push(`Cited: ${sampleIn.citedLessonIds.join(", ")}`);
    lines.push("");
  }
  if (sampleOut) {
    lines.push(`**Out-of-scope** (${sampleOut.course}): “${sampleOut.question}”`);
    lines.push("");
    lines.push(`> ${REFUSAL_MESSAGE}`);
    lines.push("");
  }

  lines.push(`_Generated by \`scripts/tutor-eval.ts\` on ${date}. Cases: ${results.length / TIERS.length} per tier set._`);
  lines.push("");

  const { writeFile, mkdir } = await import("node:fs/promises");
  await mkdir(path.dirname(OUT_FILE), { recursive: true });
  await writeFile(OUT_FILE, lines.join("\n"));
  console.log(`\nresults → ${path.relative(process.cwd(), OUT_FILE)} (${modelCalls} model calls)`);

  // Exit non-zero when more than a third of cases failed, so a regression is visible.
  const inScopeAll = results.filter((r) => r.kind === "in-scope");
  const bad = inScopeAll.filter((r) => r.refused || !r.citationCorrect).length + results.filter((r) => r.kind === "out-of-scope" && !r.refused).length;
  console.log(`summary: ${bad} failing case-runs out of ${results.length}`);
  await closeRedis();
  process.exit(bad > results.length / 3 ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
