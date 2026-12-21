import { FileText, PlayCircle, type LucideIcon } from "lucide-react";

export type Level = "beginner" | "intermediate" | "advanced";

export const LEVELS: Level[] = ["beginner", "intermediate", "advanced"];

export const LEVEL_LABEL: Record<Level, string> = {
  beginner: "Iniciante",
  intermediate: "Intermediário",
  advanced: "Avançado",
};

/** 1–3 filled bars, used next to the level label. */
export const LEVEL_BARS: Record<Level, number> = { beginner: 1, intermediate: 2, advanced: 3 };

export const LESSON_TYPE: Record<"text" | "video", { label: string; icon: LucideIcon }> = {
  text: { label: "Leitura", icon: FileText },
  video: { label: "Vídeo", icon: PlayCircle },
};

/** 45 → "45 min", 115 → "1h 55min", 120 → "2h". */
export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}h ${m}min` : `${h}h`;
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function formatDate(d: Date | string, opts: Intl.DateTimeFormatOptions = { dateStyle: "long" }): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", ...opts }).format(new Date(d));
}
