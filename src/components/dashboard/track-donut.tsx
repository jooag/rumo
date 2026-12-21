"use client";

import { Cell, Pie, PieChart, Tooltip } from "recharts";

import { useLocale, useT } from "@/i18n/client";
import type { TrackEnrollments } from "@/server/services/dashboard";

import { TooltipPanel } from "./chart-tooltip";
import { formatInt, formatPct, TRACK_COLOR } from "./format";

/** Donut of enrollments per track; the legend (with values) is rendered next to it by the caller. */
export function TrackDonut({ data }: { data: TrackEnrollments[] }) {
  const t = useT();
  const locale = useLocale();
  const total = data.reduce((s, d) => s + d.enrollments, 0);
  // Gaps/separators only make sense between ≥ 2 visible slices (a lone slice would show a seam).
  const multi = data.filter((d) => d.enrollments > 0).length > 1;
  return (
    <div className="relative mx-auto aspect-square w-full max-w-52">
      <PieChart responsive style={{ width: "100%", height: "100%" }} accessibilityLayer>
        <Pie
          data={data}
          dataKey="enrollments"
          nameKey="name"
          innerRadius="68%"
          outerRadius="100%"
          paddingAngle={multi ? 2 : 0}
          cornerRadius={4}
          stroke="var(--card)"
          strokeWidth={multi ? 2 : 0}
        >
          {data.map((t) => (
            <Cell key={t.track} fill={TRACK_COLOR[t.track]} />
          ))}
        </Pie>
        <Tooltip
          content={({ active, payload }) => {
            const row = payload?.[0]?.payload as TrackEnrollments | undefined;
            if (!active || !row) return null;
            return (
              <TooltipPanel
                title={t("Trilha {name}", { name: row.name })}
                rows={[
                  {
                    color: TRACK_COLOR[row.track],
                    label: t("Matrículas"),
                    value: `${formatInt(row.enrollments, locale)} (${formatPct(row.share, locale)})`,
                  },
                ]}
              />
            );
          }}
        />
      </PieChart>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-semibold tabular-nums">{formatInt(total, locale)}</span>
        <span className="text-xs text-muted-foreground">{total === 1 ? t("matrícula") : t("matrículas")}</span>
      </div>
    </div>
  );
}
