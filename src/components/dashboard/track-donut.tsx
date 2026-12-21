"use client";

import { Cell, Pie, PieChart, Tooltip } from "recharts";

import type { TrackEnrollments } from "@/server/services/dashboard";

import { TooltipPanel } from "./chart-tooltip";
import { formatInt, formatPct, TRACK_COLOR } from "./format";

/** Donut of enrollments per track; the legend (with values) is rendered next to it by the caller. */
export function TrackDonut({ data }: { data: TrackEnrollments[] }) {
  const total = data.reduce((s, t) => s + t.enrollments, 0);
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
            const t = payload?.[0]?.payload as TrackEnrollments | undefined;
            if (!active || !t) return null;
            return (
              <TooltipPanel
                title={`Trilha ${t.name}`}
                rows={[
                  {
                    color: TRACK_COLOR[t.track],
                    label: "Matrículas",
                    value: `${formatInt(t.enrollments)} (${formatPct(t.share)})`,
                  },
                ]}
              />
            );
          }}
        />
      </PieChart>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-2xl font-semibold tabular-nums">{formatInt(total)}</span>
        <span className="text-xs text-muted-foreground">matrículas</span>
      </div>
    </div>
  );
}
