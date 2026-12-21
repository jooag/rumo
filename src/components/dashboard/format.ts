/** pt-BR formatting helpers for dashboard numbers (shared by server and client components). */

const intFmt = new Intl.NumberFormat("pt-BR");
const pctFmt = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 0,
});
const pct1Fmt = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  maximumFractionDigits: 1,
});

export const formatInt = (n: number) => intFmt.format(n);
/** 0.4545 → "45%" */
export const formatPct = (ratio: number) => pctFmt.format(ratio);
/** 0.4545 → "45,5%" */
export const formatPct1 = (ratio: number) => pct1Fmt.format(ratio);

/** "2026-12-14" → "14/12" (date-only strings, no timezone shift). */
export function formatWeek(isoDate: string): string {
  const [, m, d] = isoDate.split("-");
  return `${d}/${m}`;
}

const updatedFmt = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});
export const formatUpdatedAt = (iso: string) => updatedFmt.format(new Date(iso));

export type Delta = { label: string; trend: "up" | "down" | "flat" | "new" };

/** Relative change current vs previous: "+12%", "−8%", "0%", or "novo" when previous is 0. */
export function relativeDelta(current: number, previous: number): Delta {
  if (previous === 0) return current === 0 ? { label: "0%", trend: "flat" } : { label: "novo", trend: "new" };
  const change = (current - previous) / previous;
  if (Math.abs(change) < 0.005) return { label: "0%", trend: "flat" };
  const label = `${change > 0 ? "+" : "−"}${pctFmt.format(Math.abs(change))}`;
  return { label, trend: change > 0 ? "up" : "down" };
}

/** Track colors as CSS variables (theme-aware: they switch in .dark). */
export const TRACK_COLOR: Record<string, string> = {
  flow: "var(--flow)",
  focus: "var(--focus)",
  mastery: "var(--mastery)",
};
