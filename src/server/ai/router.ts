import "server-only";
import { generateText, Output, type LanguageModel } from "ai";
import { z } from "zod";
import type { ScopeLesson } from "./context";
import { buildRouterPrompt, ROUTER_SYSTEM_PROMPT } from "./prompts";
import { lowThinking, MODEL_MAX_RETRIES, routerModel } from "./provider";

/**
 * Routed tier, step 1: the router model reads a catalog of lesson summaries
 * and returns up to 6 lesson ids. Ids outside the scope are dropped — model
 * output is never trusted.
 */

export const MAX_ROUTED_LESSONS = 6;

export const routerSchema = z.object({
  lesson_ids: z
    .array(z.string())
    .max(MAX_ROUTED_LESSONS)
    .describe("Ids das aulas relevantes, da mais para a menos relevante (no máximo 6). Lista vazia se nenhuma serve."),
});

const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

/** One catalog entry per lesson; falls back to the lesson opening when there is no summary yet. */
export function renderCatalog(list: readonly ScopeLesson[]): string {
  return list
    .map((l) => {
      const summary = l.aiSummary ? oneLine(l.aiSummary) : `${oneLine(l.contentMd).slice(0, 400)}…`;
      return `- id: ${l.id}\n  curso: ${l.courseTitle}\n  módulo: ${l.moduleTitle}\n  título: ${l.title}\n  resumo: ${summary}`;
    })
    .join("\n");
}

/** Keeps only ids that belong to the scope, in order, without duplicates, at most 6. */
export function sanitizeRoutedIds(ids: readonly string[] | undefined, scope: ReadonlySet<string>): string[] {
  const out: string[] = [];
  for (const raw of ids ?? []) {
    const id = raw.trim();
    if (scope.has(id) && !out.includes(id)) out.push(id);
    if (out.length === MAX_ROUTED_LESSONS) break;
  }
  return out;
}

export type RouteResult = {
  lessonIds: string[];
  rawIds: string[];
  inputTokens?: number;
  outputTokens?: number;
};

/** How many of the student's previous questions the router sees (follow-up context). */
export const ROUTER_PREVIOUS_QUESTIONS = 3;

export async function routeQuestion(
  question: string,
  list: readonly ScopeLesson[],
  opts: {
    model?: LanguageModel;
    abortSignal?: AbortSignal;
    /** The student's earlier questions in this thread, oldest first; the last ROUTER_PREVIOUS_QUESTIONS are used. */
    previousQuestions?: readonly string[];
  } = {},
): Promise<RouteResult> {
  const previous = (opts.previousQuestions ?? []).slice(-ROUTER_PREVIOUS_QUESTIONS);
  const result = await generateText({
    model: opts.model ?? routerModel(),
    system: ROUTER_SYSTEM_PROMPT,
    prompt: buildRouterPrompt(renderCatalog(list), question, previous),
    output: Output.object({ name: "lesson_selection", schema: routerSchema }),
    providerOptions: lowThinking,
    maxRetries: MODEL_MAX_RETRIES,
    abortSignal: opts.abortSignal,
  });
  const rawIds = result.output.lesson_ids;
  const lessonIds = sanitizeRoutedIds(rawIds, new Set(list.map((l) => l.id)));
  if (rawIds.length !== lessonIds.length) {
    console.warn(`[tutor] router returned ${rawIds.length - lessonIds.length} id(s) outside the scope; dropped`);
  }
  return {
    lessonIds,
    rawIds,
    inputTokens: result.usage.inputTokens, // `totalUsage` is the deprecated alias
    outputTokens: result.usage.outputTokens,
  };
}
