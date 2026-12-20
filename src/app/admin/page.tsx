import { BookOpenCheck, GraduationCap, TrendingUp, Users } from "lucide-react";
import type { Metadata } from "next";

import { Stagger, StaggerItem } from "@/components/layout/motion";
import { PageHeader } from "@/components/layout/page-header";
import { TrackBadge } from "@/components/layout/track-badge";
import { TRACK_ORDER, TRACKS } from "@/components/layout/tracks";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };
// Behind an auth-gated (blocking) layout: instant-navigation validation would render it without
// cookies and hit the login redirect, so it is opted out explicitly.
export const instant = false;

// TODO: wire to API — replace with GET /api/v1/admin/dashboard (SQL-computed KPIs + Recharts charts).
const MOCK_KPIS = [
  { label: "Alunos ativos (30d)", value: "38", delta: "+12%", icon: Users },
  { label: "Matrículas", value: "126", delta: "+8%", icon: GraduationCap },
  { label: "Taxa de conclusão", value: "41%", delta: "+3 p.p.", icon: TrendingUp },
  { label: "Aulas concluídas", value: "1.284", delta: "+21%", icon: BookOpenCheck },
];

const MOCK_BARS = [32, 45, 38, 52, 61, 48, 70, 66, 58, 74, 81, 69];
const MOCK_TRACK_COMPLETION = { flow: 68, focus: 39, mastery: 17 } as const;

export default function AdminDashboardPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Visão geral"
        title="Dashboard"
        description="Engajamento, progresso e pontos de abandono nas trilhas."
      />

      <section aria-labelledby="kpi-title">
        <h2 id="kpi-title" className="sr-only">
          Indicadores
        </h2>
        <Stagger className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
          {MOCK_KPIS.map(({ label, value, delta, icon: Icon }) => (
            <StaggerItem key={label} className="rounded-2xl border bg-card p-4 shadow-soft md:p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground md:text-sm">{label}</p>
                <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
              </div>
              <p className="mt-3 font-mono text-2xl font-semibold tracking-tight tabular-nums md:text-3xl">
                {value}
              </p>
              <p className="mt-1 text-xs font-medium text-success">{delta} vs. mês anterior</p>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      <div className="grid gap-4 lg:grid-cols-5">
        <section
          aria-labelledby="chart-activity"
          className="rounded-2xl border bg-card p-5 shadow-soft lg:col-span-3"
        >
          <div className="mb-6 flex items-center justify-between">
            <h2 id="chart-activity" className="text-base md:text-base">
              Aulas concluídas por semana
            </h2>
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">Prévia</span>
          </div>
          {/* Placeholder chart — replaced by a Recharts component in src/components/dashboard. */}
          <div className="flex h-48 items-end gap-1.5 md:gap-2.5" aria-hidden="true">
            {MOCK_BARS.map((h, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-md bg-gradient-to-t from-focus/40 to-focus/80"
                style={{ height: `${h}%` }}
              />
            ))}
          </div>
        </section>

        <section
          aria-labelledby="chart-tracks"
          className="rounded-2xl border bg-card p-5 shadow-soft lg:col-span-2"
        >
          <h2 id="chart-tracks" className="mb-6 text-base md:text-base">
            Conclusão por trilha
          </h2>
          <ul className="space-y-5">
            {TRACK_ORDER.map((slug) => {
              const pct = MOCK_TRACK_COMPLETION[slug];
              return (
                <li key={slug} className={cn(TRACKS[slug].scope, "space-y-2")}>
                  <div className="flex items-center justify-between">
                    <TrackBadge track={slug} />
                    <span className="font-mono text-sm font-medium tabular-nums">{pct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-track-soft">
                    <div className="h-full rounded-full bg-track-gradient" style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section aria-labelledby="dropoff" className="rounded-2xl border bg-card p-5 shadow-soft">
        <h2 id="dropoff" className="mb-4 text-base md:text-base">
          Aulas com maior abandono
        </h2>
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="h-4 flex-1 rounded-md skeleton-shimmer" />
              <div className="h-4 w-12 rounded-md skeleton-shimmer" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
