import { FileText, PlayCircle, type LucideIcon } from "lucide-react";

import type { Locale } from "@/i18n/config";
import { formatDate as formatDateIn } from "@/i18n/format";
import type { T } from "@/i18n/translate";

export type Level = "beginner" | "intermediate" | "advanced";

export const LEVELS: Level[] = ["beginner", "intermediate", "advanced"];

/**
 * Portuguese source labels (gettext keys): translate at render time with
 * `levelLabel(t, level)` (or `t(LEVEL_LABEL[level])`). English entries live in
 * src/i18n/catalog/en-course.ts.
 */
export const LEVEL_LABEL: Record<Level, string> = {
  beginner: "Iniciante",
  intermediate: "Intermediário",
  advanced: "Avançado",
};

/** 1–3 filled bars, used next to the level label. */
export const LEVEL_BARS: Record<Level, number> = { beginner: 1, intermediate: 2, advanced: 3 };

/** `label` is the Portuguese source: render `lessonTypeLabel(t, type)` (or `t(LESSON_TYPE[type].label)`). */
export const LESSON_TYPE: Record<"text" | "video", { label: string; icon: LucideIcon }> = {
  text: { label: "Leitura", icon: FileText },
  video: { label: "Vídeo", icon: PlayCircle },
};

/** Literal t() calls so the catalog test sees every label key. */
export function levelLabel(t: T, level: Level): string {
  switch (level) {
    case "beginner":
      return t("Iniciante");
    case "intermediate":
      return t("Intermediário");
    case "advanced":
      return t("Avançado");
  }
}

export function lessonTypeLabel(t: T, type: "text" | "video"): string {
  return type === "video" ? t("Vídeo") : t("Leitura");
}

/**
 * 45 → "45 min", 115 → "1h 55min", 120 → "2h" (pt); 115 → "1h 55m" in
 * English. `locale` defaults to Portuguese for existing callers.
 */
export function formatDuration(min: number, locale: Locale = "pt"): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!m) return `${h}h`;
  return locale === "en" ? `${h}h ${m}m` : `${h}h ${m}min`;
}

/**
 * "3 aulas" from words the caller already translated: plural(n, t("aula"), t("aulas")).
 * Works for English as well (same 1-vs-other rule).
 */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * Kept for existing callers (Portuguese by default; pass `locale` as the third
 * argument). New code: formatDate(locale, d, opts) from "@/i18n/format".
 */
export function formatDate(
  d: Date | string,
  opts: Intl.DateTimeFormatOptions = { dateStyle: "long" },
  locale: Locale = "pt",
): string {
  return formatDateIn(locale, d, opts);
}
