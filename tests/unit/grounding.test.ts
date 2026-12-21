import { describe, expect, it } from "vitest";
import {
  decideAnswer,
  MIN_QUOTE_CHARS,
  normalizeForMatch,
  normalizeQuestion,
  quoteAppearsIn,
  validateCitations,
} from "@/server/ai/grounding";
import { REFUSAL_MESSAGE } from "@/server/ai/prompts";
import { sanitizeRoutedIds } from "@/server/ai/router";

const L1 = "11111111-1111-4111-8111-111111111111";
const L2 = "22222222-2222-4222-8222-222222222222";
const lessons = new Map([
  [
    L1,
    "## Janela de contexto\n\nA **janela de contexto** é a quantidade máxima de tokens que o modelo\nconsegue considerar de uma vez — prompt e resposta somados.\n\n- Modelos maiores não são sempre melhores.",
  ],
  [L2, "Temperatura controla a aleatoriedade: valores perto de 0 deixam as respostas mais previsíveis."],
]);

describe("normalizeForMatch", () => {
  it("folds accents, case, whitespace and markdown decoration", () => {
    expect(normalizeForMatch("  A **Janela**\n de   CONTEXTO é  ")).toBe("a janela de contexto e");
    expect(normalizeForMatch("“aspas” — travessão…")).toBe('"aspas" - travessao...');
    expect(normalizeForMatch("- item de lista\n1. outro")).toBe("item de lista outro");
  });
});

describe("quoteAppearsIn", () => {
  it("matches a verbatim excerpt across line breaks and bold markers", () => {
    expect(quoteAppearsIn("A janela de contexto é a quantidade máxima de tokens que o modelo consegue considerar", lessons.get(L1)!)).toBe(true);
  });
  it("ignores accents/case differences and surrounding ellipses/quotes", () => {
    expect(quoteAppearsIn('"...a JANELA DE CONTEXTO e a quantidade maxima de tokens..."', lessons.get(L1)!)).toBe(true);
  });
  it("accepts a final period where the lesson continues", () => {
    expect(quoteAppearsIn("Temperatura controla a aleatoriedade.", lessons.get(L2)!)).toBe(true);
  });
  it("rejects paraphrases", () => {
    expect(quoteAppearsIn("A janela de contexto é o limite de tokens do modelo", lessons.get(L1)!)).toBe(false);
  });
});

describe("validateCitations", () => {
  it("drops ids that were not sent, short quotes and quotes not in the lesson", () => {
    const res = validateCitations(
      [
        { lesson_id: L1, quote: "quantidade máxima de tokens que o modelo" },
        { lesson_id: "33333333-3333-4333-8333-333333333333", quote: "quantidade máxima de tokens" },
        { lesson_id: L2, quote: "valores" },
        { lesson_id: L2, quote: "temperatura alta deixa tudo criativo" },
      ],
      lessons,
    );
    expect(res.valid).toEqual([{ lesson_id: L1, quote: "quantidade máxima de tokens que o modelo" }]);
    expect(res.dropped.map((d) => d.reason)).toEqual(["unknown_lesson", "quote_too_short", "quote_not_found"]);
    expect("valores".length).toBeLessThan(MIN_QUOTE_CHARS);
  });
  it("keeps one citation per lesson", () => {
    const res = validateCitations(
      [
        { lesson_id: L2, quote: "Temperatura controla a aleatoriedade" },
        { lesson_id: L2, quote: "deixam as respostas mais previsíveis" },
      ],
      lessons,
    );
    expect(res.valid).toHaveLength(1);
  });
  it("handles undefined citations", () => {
    expect(validateCitations(undefined, lessons)).toEqual({ valid: [], dropped: [] });
  });
});

describe("decideAnswer (refusal policy)", () => {
  const good = { lesson_id: L2, quote: "Temperatura controla a aleatoriedade" };

  it("keeps a grounded answer", () => {
    const r = decideAnswer({ status: "answered", answer: "  A temperatura controla a aleatoriedade.  ", citations: [good] }, lessons);
    expect(r).toMatchObject({ refused: false, refusalReason: null, answer: "A temperatura controla a aleatoriedade.", citations: [good] });
  });
  it("refuses on not_found even if the model wrote text", () => {
    const r = decideAnswer({ status: "not_found", answer: "Paris é a capital da França.", citations: [good] }, lessons);
    expect(r).toMatchObject({ refused: true, refusalReason: "not_found", answer: REFUSAL_MESSAGE, citations: [] });
  });
  it("refuses when every citation fails grounding", () => {
    const r = decideAnswer(
      { status: "answered", answer: "Algo", citations: [{ lesson_id: L1, quote: "texto que não existe na aula" }] },
      lessons,
    );
    expect(r).toMatchObject({ refused: true, refusalReason: "no_valid_citations", answer: REFUSAL_MESSAGE });
  });
  it("refuses an answered status without text or without citations", () => {
    expect(decideAnswer({ status: "answered", answer: " ", citations: [good] }, lessons).refusalReason).toBe("empty_answer");
    expect(decideAnswer({ status: "answered", answer: "Oi", citations: [] }, lessons).refusalReason).toBe("no_valid_citations");
    expect(decideAnswer(null, lessons).refused).toBe(true);
  });
});

describe("helpers", () => {
  it("normalizeQuestion makes cache keys stable", () => {
    expect(normalizeQuestion("  O que é   Temperatura?? ")).toBe(normalizeQuestion("o que e temperatura"));
  });
  it("sanitizeRoutedIds drops out-of-scope ids, dedupes and caps at 6", () => {
    const scope = new Set(["a", "b", "c", "d", "e", "f", "g"]);
    expect(sanitizeRoutedIds(["x", "a", "a", " b ", "c", "d", "e", "f", "g"], scope)).toEqual(["a", "b", "c", "d", "e", "f"]);
    expect(sanitizeRoutedIds(undefined, scope)).toEqual([]);
  });
});
