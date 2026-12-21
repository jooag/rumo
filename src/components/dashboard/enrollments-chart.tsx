"use client";

import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";

import { useLocale, useT } from "@/i18n/client";
import type { WeeklyPoint } from "@/server/services/dashboard";

import { TooltipPanel } from "./chart-tooltip";
import { formatInt, formatWeek } from "./format";

const SERIES = [
  { key: "enrollments", color: "var(--chart-2)" },
  { key: "completions", color: "var(--chart-1)" },
] as const;

/** Weekly enrollments vs course completions (same unit → one y-axis). */
export function EnrollmentsChart({ data }: { data: WeeklyPoint[] }) {
  const t = useT();
  const locale = useLocale();
  const total = data.reduce((s, p) => s + p.enrollments, 0);
  const label = (s: (typeof SERIES)[number]) => (s.key === "enrollments" ? t("Matrículas") : t("Conclusões"));
  const week = (iso: string) => formatWeek(iso, locale);
  return (
    <figure className="flex h-full flex-col gap-3">
      <AreaChart
        responsive
        data={data}
        margin={{ top: 8, right: 8, bottom: 0, left: -16 }}
        style={{ width: "100%", height: 240 }}
        accessibilityLayer
      >
        <defs>
          {SERIES.map((s) => (
            <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis
          dataKey="weekStart"
          tickFormatter={week}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={16}
          tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
        />
        <YAxis
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          width={40}
          tick={{
            fill: "var(--muted-foreground)",
            fontSize: 11,
            fontFamily: "var(--font-geist-mono)",
          }}
        />
        <Tooltip
          cursor={{
            stroke: "var(--muted-foreground)",
            strokeOpacity: 0.4,
            strokeDasharray: "4 4",
          }}
          content={({ active, payload }) => {
            const p = payload?.[0]?.payload as WeeklyPoint | undefined;
            if (!active || !p) return null;
            return (
              <TooltipPanel
                title={t("Semana de {date}", { date: week(p.weekStart) })}
                rows={SERIES.map((s) => ({
                  color: s.color,
                  label: label(s),
                  value: formatInt(p[s.key], locale),
                }))}
              />
            );
          }}
        />
        {SERIES.map((s) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={label(s)}
            stroke={s.color}
            strokeWidth={2}
            fill={`url(#fill-${s.key})`}
            activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
          />
        ))}
      </AreaChart>
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {SERIES.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-0.5 w-3 rounded-full" style={{ background: s.color }} />
            {label(s)}
          </span>
        ))}
        <span className="ml-auto tabular-nums">{t("{n} matrículas em 12 semanas", { n: formatInt(total, locale) })}</span>
      </figcaption>
    </figure>
  );
}
