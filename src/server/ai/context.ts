import "server-only";
import { createHash } from "node:crypto";
import { and, asc, eq, inArray, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { Locale } from "@/i18n/config";
import { db } from "@/server/db";
import { courses, lessons, modules } from "@/server/db/schema";
import { env } from "@/server/env";

/**
 * Context builder: loads the lessons of a scope and decides between the two
 * retrieval tiers (SPEC M4 retrieval):
 *   - full-context: every lesson of the scope fits in TUTOR_MAX_CONTEXT_TOKENS
 *   - routed: a router call picks ≤ 6 lessons from their summaries first
 */

export type ScopeLesson = {
  id: string;
  title: string;
  moduleTitle: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  contentMd: string;
  aiSummary: string | null;
};

/**
 * English column when the locale is English and a translation exists, else the
 * Portuguese source. Same rule as `localized` in src/server/i18n/content.ts,
 * inlined because that module pulls in next/headers + next/root-params, which
 * scripts (tutor eval, tsx) cannot load.
 */
function inLocale(locale: Locale, pt: AnyPgColumn, en: AnyPgColumn): SQL<string> | AnyPgColumn {
  return locale === "en" ? sql<string>`coalesce(${en}, ${pt})` : pt;
}

/**
 * Lessons of published courses in `courseIds` (or of any status when
 * `includeDrafts`), in syllabus order. With `locale: "en"` titles and content
 * are the English versions (Portuguese where a translation is missing): this
 * is the text the model reads AND the text quotes are verified against.
 * Summaries (ai_summary, router catalog only) exist in Portuguese only.
 */
export async function loadScopeLessons(
  courseIds: readonly string[],
  opts: { includeDrafts?: boolean; locale?: Locale } = {},
): Promise<ScopeLesson[]> {
  const locale = opts.locale ?? "pt";
  if (courseIds.length === 0) return [];
  const where = opts.includeDrafts
    ? inArray(lessons.courseId, [...courseIds])
    : and(inArray(lessons.courseId, [...courseIds]), eq(courses.status, "published"));
  return db
    .select({
      id: lessons.id,
      title: inLocale(locale, lessons.title, lessons.titleEn),
      moduleTitle: inLocale(locale, modules.title, modules.titleEn),
      courseId: courses.id,
      courseTitle: inLocale(locale, courses.title, courses.titleEn),
      courseSlug: courses.slug,
      contentMd: inLocale(locale, lessons.contentMd, lessons.contentMdEn),
      aiSummary: lessons.aiSummary,
    })
    .from(lessons)
    .innerJoin(modules, eq(modules.id, lessons.moduleId))
    .innerJoin(courses, eq(courses.id, lessons.courseId))
    .where(where)
    .orderBy(asc(courses.title), asc(modules.position), asc(lessons.position)) as Promise<ScopeLesson[]>;
}

/**
 * Rough token estimate without a tokenizer: ~3.5 characters per token for
 * pt-BR prose + markdown (deliberately pessimistic so we switch to the routed
 * tier before hitting the real limit).
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3.5);
}

const escapeAttr = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** A lesson body must not be able to close its own tag (prompt-injection hygiene). */
const escapeBody = (s: string) => s.replace(/<\/?lesson\b/gi, (m) => m.replace("<", "&lt;"));

/**
 * <lesson id="…" title="…" module="…">content_md</lesson>, one per lesson.
 * When the lessons span several courses (global tutor), each tag also carries
 * course="…" so the model can tell courses apart.
 */
export function renderLessons(list: readonly ScopeLesson[]): string {
  const multiCourse = new Set(list.map((l) => l.courseId)).size > 1;
  return list
    .map((l) => {
      const course = multiCourse ? ` course="${escapeAttr(l.courseTitle)}"` : "";
      return `<lesson id="${l.id}"${course} title="${escapeAttr(l.title)}" module="${escapeAttr(l.moduleTitle)}">\n${escapeBody(l.contentMd.trim())}\n</lesson>`;
    })
    .join("\n\n");
}

export type Tier = "full" | "routed";

export function chooseTier(
  list: readonly ScopeLesson[],
  opts: { force?: Tier; maxTokens?: number } = {},
): { tier: Tier; estimatedTokens: number } {
  const estimatedTokens = estimateTokens(renderLessons(list));
  if (opts.force) return { tier: opts.force, estimatedTokens };
  const budget = opts.maxTokens ?? env.TUTOR_MAX_CONTEXT_TOKENS;
  return { tier: estimatedTokens <= budget ? "full" : "routed", estimatedTokens };
}

/**
 * Content version of a scope for the answer cache: changes whenever any
 * lesson's id/title/content changes (independent of courses.updated_at being
 * bumped by lesson edits).
 */
export function contentVersion(list: readonly ScopeLesson[]): string {
  const h = createHash("sha256");
  for (const l of list) h.update(l.id).update("\0").update(l.title).update("\0").update(l.contentMd).update("\0");
  return h.digest("hex").slice(0, 16);
}
