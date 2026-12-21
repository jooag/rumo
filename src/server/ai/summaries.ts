import "server-only";
import { generateText, Output, type LanguageModel } from "ai";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db";
import { lessons } from "@/server/db/schema";
import { buildSummaryPrompt, SUMMARY_SYSTEM_PROMPT } from "./prompts";
import { lowThinking, MODEL_MAX_RETRIES, modelNames, routerModel } from "./provider";
import { lessonSourceHash } from "./summary-hash";

/**
 * Lesson summaries (lessons.ai_summary): a 2–3 sentence description plus the
 * explicit topics/terms/examples the lesson covers. Shown in the syllabus and
 * read by the tutor router, so the topic list matters more than the prose.
 */

export const summarySchema = z.object({
  description: z.string().describe("2 a 3 frases sobre o que a aula ensina."),
  topics: z
    .array(z.string())
    .min(1)
    .max(14)
    .describe("Tópicos, termos, definições, ferramentas e exemplos específicos cobertos pela aula."),
});

export type SummaryParts = z.infer<typeof summarySchema>;

/** Stored format: description, blank line, "Tópicos: a; b; c." */
export function formatSummary(parts: SummaryParts): string {
  const topics = parts.topics
    .map((t) => t.trim().replace(/[.;]+$/, ""))
    .filter(Boolean)
    .join("; ");
  return `${parts.description.trim()}\n\nTópicos: ${topics}.`;
}

export async function generateSummaryText(
  title: string,
  contentMd: string,
  opts: { model?: LanguageModel } = {},
): Promise<string> {
  const result = await generateText({
    model: opts.model ?? routerModel(),
    system: SUMMARY_SYSTEM_PROMPT,
    prompt: buildSummaryPrompt(title, contentMd),
    output: Output.object({ name: "lesson_summary", schema: summarySchema }),
    providerOptions: lowThinking,
    maxRetries: MODEL_MAX_RETRIES,
  });
  return formatSummary(result.output);
}

export type RegenerateResult = "skipped" | "generated" | "missing";

/**
 * (Re)generates the summary of one lesson if sha256(title + content) changed.
 * Called fire-and-forget after an admin saves a lesson:
 *   void regenerateLessonSummary(id).catch((e) => console.error(e));
 */
export async function regenerateLessonSummary(lessonId: string): Promise<void> {
  await regenerateLessonSummaryDetailed(lessonId);
}

/** Same as regenerateLessonSummary, but reports what happened (used by scripts). */
export async function regenerateLessonSummaryDetailed(
  lessonId: string,
  opts: { force?: boolean } = {},
): Promise<{ result: RegenerateResult; summary?: string; hash?: string; model?: string; at?: Date }> {
  const [row] = await db
    .select({
      title: lessons.title,
      contentMd: lessons.contentMd,
      hash: lessons.aiSummarySourceHash,
      summary: lessons.aiSummary,
    })
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .limit(1);
  if (!row) return { result: "missing" };

  const hash = lessonSourceHash(row.title, row.contentMd);
  if (!opts.force && row.summary && row.hash === hash) {
    return { result: "skipped", summary: row.summary, hash };
  }

  const summary = await generateSummaryText(row.title, row.contentMd);
  const at = new Date();
  const model = modelNames.router;
  // Write only if the lesson did not change while we were generating.
  const [current] = await db
    .select({ title: lessons.title, contentMd: lessons.contentMd })
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .limit(1);
  if (!current || lessonSourceHash(current.title, current.contentMd) !== hash) {
    return { result: "skipped" };
  }
  await db
    .update(lessons)
    // A new (Portuguese) summary makes the stored English translation stale: drop it,
    // so English pages fall back to the new summary until it is translated again.
    .set({ aiSummary: summary, aiSummaryEn: null, aiSummarySourceHash: hash, aiSummaryModel: model, aiSummaryAt: at })
    .where(eq(lessons.id, lessonId));
  return { result: "generated", summary, hash, model, at };
}
