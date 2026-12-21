import "server-only";
import { REFUSAL_MESSAGE } from "./prompts";

/**
 * Server-side refusal policy (SPEC M4 refusal-policy). Pure functions: no
 * I/O, no model calls — unit-tested in tests/unit/grounding.test.ts.
 *
 * 1. A citation's lesson_id must be one of the lessons sent in this request.
 * 2. Its quote must appear in that lesson's content (after normalization).
 * 3. status "not_found", an empty answer, or no valid citation left → the
 *    answer is replaced by the fixed refusal phrase.
 */

export type RawCitation = { lesson_id: string; quote: string };

export type DropReason = "unknown_lesson" | "quote_too_short" | "quote_not_found";

export type CitationCheck = {
  valid: RawCitation[];
  dropped: Array<RawCitation & { reason: DropReason }>;
};

/** Quotes shorter than this (after normalization) prove nothing ("a", "SQL"). */
export const MIN_QUOTE_CHARS = 12;

/**
 * Normalization used for the grounding comparison:
 * - Unicode NFD + strip combining marks (accents: "não" == "nao")
 * - lowercase
 * - typographic quotes/dashes/ellipsis → ASCII
 * - markdown decoration the model tends to drop when quoting (** _ ` # > |)
 *   and list bullets at line start are removed
 * - every run of whitespace → one space; trimmed
 */
export function normalizeForMatch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u2033«»]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, "")
    .replace(/[*_`#>|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Strips leading/trailing ellipses and quote marks the model adds around an excerpt. */
function trimQuoteDecorations(normalizedQuote: string): string {
  return normalizedQuote
    .replace(/^(?:\.\.\.|["'\s])+/, "")
    .replace(/(?:\.\.\.|["'\s])+$/, "")
    .trim();
}

/** True when `quote` occurs in `content` after normalizing both. */
export function quoteAppearsIn(quote: string, content: string): boolean {
  const q = trimQuoteDecorations(normalizeForMatch(quote));
  if (q.length === 0) return false;
  const c = normalizeForMatch(content);
  if (c.includes(q)) return true;
  // A quote ending in a period that the lesson continues with a comma/colon is still verbatim.
  const withoutFinalPunct = q.replace(/[.;:,!?]+$/, "");
  return withoutFinalPunct.length >= MIN_QUOTE_CHARS && c.includes(withoutFinalPunct);
}

/**
 * Checks every citation against the lessons that were actually sent to the
 * model (`lessonContent`: id → content_md). Keeps the first valid quote per
 * lesson so chips are not duplicated.
 */
export function validateCitations(
  citations: readonly RawCitation[] | undefined,
  lessonContent: ReadonlyMap<string, string>,
): CitationCheck {
  const valid: RawCitation[] = [];
  const dropped: CitationCheck["dropped"] = [];
  const seen = new Set<string>();

  for (const c of citations ?? []) {
    const content = lessonContent.get(c.lesson_id);
    if (content === undefined) {
      dropped.push({ ...c, reason: "unknown_lesson" });
      continue;
    }
    if (trimQuoteDecorations(normalizeForMatch(c.quote ?? "")).length < MIN_QUOTE_CHARS) {
      dropped.push({ ...c, reason: "quote_too_short" });
      continue;
    }
    if (!quoteAppearsIn(c.quote, content)) {
      dropped.push({ ...c, reason: "quote_not_found" });
      continue;
    }
    if (seen.has(c.lesson_id)) continue;
    seen.add(c.lesson_id);
    valid.push(c);
  }
  return { valid, dropped };
}

export type ModelAnswer = {
  status: "answered" | "not_found";
  answer: string;
  citations: RawCitation[];
};

export type RefusalReason = "not_found" | "empty_answer" | "no_valid_citations";

export type GroundedAnswer = {
  refused: boolean;
  refusalReason: RefusalReason | null;
  answer: string;
  citations: RawCitation[];
  check: CitationCheck;
};

/** Applies the refusal policy to a complete model answer. */
export function decideAnswer(
  model: Partial<ModelAnswer> | null | undefined,
  lessonContent: ReadonlyMap<string, string>,
): GroundedAnswer {
  const check = validateCitations(model?.citations, lessonContent);
  const refuse = (reason: RefusalReason): GroundedAnswer => ({
    refused: true,
    refusalReason: reason,
    answer: REFUSAL_MESSAGE,
    citations: [],
    check,
  });

  if (!model || model.status !== "answered") return refuse("not_found");
  if (!model.answer || model.answer.trim().length === 0) return refuse("empty_answer");
  if (check.valid.length === 0) return refuse("no_valid_citations");
  return { refused: false, refusalReason: null, answer: model.answer.trim(), citations: check.valid, check };
}

/** Normalized form of a question for the answer-cache key. */
export function normalizeQuestion(question: string): string {
  return normalizeForMatch(question).replace(/[?!.]+$/, "").trim();
}
