import { createHash } from "node:crypto";

/**
 * Hash of the text a lesson summary was generated from (lessons.ai_summary_source_hash).
 * A mismatch means the summary is stale.
 *
 * No "server-only" import on purpose: this pure function is shared with
 * scripts/seed.ts (plain tsx, outside the react-server condition) so a fresh
 * seed can tell whether a fixture summary still matches the lesson.
 */
export function lessonSourceHash(title: string, contentMd: string): string {
  return createHash("sha256").update(`${title}\n\n${contentMd}`).digest("hex");
}

/** Key of a lesson in src/server/db/seed-data/summaries.json: course slug / module position / lesson position. */
export function summaryFixtureKey(courseSlug: string, modulePosition: number, lessonPosition: number): string {
  return `${courseSlug}/${modulePosition}/${lessonPosition}`;
}

export type SummaryFixtureEntry = {
  title: string;
  hash: string;
  summary: string;
  model: string;
  generatedAt: string;
};

export type SummaryFixture = Record<string, SummaryFixtureEntry>;
