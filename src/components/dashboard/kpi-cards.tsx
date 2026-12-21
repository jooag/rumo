import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpenCheck,
  GraduationCap,
  Minus,
  Sparkles,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";

import { Stagger, StaggerItem } from "@/components/layout/motion";
import { cn } from "@/lib/utils";
import type { DashboardKpis } from "@/server/services/dashboard";

import { type Delta, formatInt, formatPct1, relativeDelta } from "./format";

type Kpi = {
  label: string;
  value: string;
  icon: LucideIcon;
  /** Small line under the value: either a delta vs the previous period or plain context. */
  delta?: Delta & { period: string };
  note?: string;
};

const TREND_STYLE: Record<Delta["trend"], { className: string; icon: LucideIcon }> = {
  up: { className: "text-success", icon: ArrowUpRight },
  down: { className: "text-destructive", icon: ArrowDownRight },
  flat: { className: "text-muted-foreground", icon: Minus },
  new: { className: "text-success", icon: Sparkles },
};

export function KpiCards({ kpis }: { kpis: DashboardKpis }) {
  const items: Kpi[] = [
    {
      label: "Matrículas",
      value: formatInt(kpis.totalEnrollments),
      icon: GraduationCap,
      note: `${formatInt(kpis.enrollmentsLast30d)} nos últimos 30 dias`,
      delta: {
        ...relativeDelta(kpis.enrollmentsLast30d, kpis.enrollmentsPrev30d),
        period: "vs. 30 dias anteriores",
      },
    },
    {
      label: "Alunos ativos (7 dias)",
      value: formatInt(kpis.activeStudents7d),
      icon: Users,
      delta: {
        ...relativeDelta(kpis.activeStudents7d, kpis.activeStudentsPrev7d),
        period: "vs. semana anterior",
      },
    },
    {
      label: "Taxa de conclusão",
      value: formatPct1(kpis.completionRate),
      icon: TrendingUp,
      note: `${formatInt(kpis.completedEnrollments)} de ${formatInt(kpis.totalEnrollments)} matrículas concluídas`,
    },
    {
      label: "Aulas concluídas",
      value: formatInt(kpis.lessonsCompleted),
      icon: BookOpenCheck,
      note: `${formatInt(kpis.lessonsCompletedLast30d)} nos últimos 30 dias`,
      delta: {
        ...relativeDelta(kpis.lessonsCompletedLast30d, kpis.lessonsCompletedPrev30d),
        period: "vs. 30 dias anteriores",
      },
    },
  ];

  return (
    <Stagger className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
      {items.map(({ label, value, icon: Icon, delta, note }) => {
        const trend = delta ? TREND_STYLE[delta.trend] : null;
        const TrendIcon = trend?.icon;
        return (
          <StaggerItem
            key={label}
            className="flex flex-col rounded-2xl border bg-card p-4 shadow-soft md:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground md:text-sm">{label}</p>
              <span className="flex size-8 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Icon className="size-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums md:text-3xl">
              {value}
            </p>
            <div className="mt-auto space-y-0.5 pt-2 text-xs">
              {delta && trend && TrendIcon && (
                <p className="flex flex-wrap items-center gap-x-1">
                  <span className={cn("inline-flex items-center gap-0.5 font-medium", trend.className)}>
                    <TrendIcon className="size-3.5" aria-hidden="true" />
                    <span className="font-mono tabular-nums">{delta.label}</span>
                  </span>
                  <span className="text-muted-foreground">{delta.period}</span>
                </p>
              )}
              {note && <p className="text-muted-foreground">{note}</p>}
            </div>
          </StaggerItem>
        );
      })}
    </Stagger>
  );
}
