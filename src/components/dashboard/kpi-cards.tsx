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
import { getLocale, getT } from "@/i18n/server";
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

export async function KpiCards({ kpis }: { kpis: DashboardKpis }) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const int = (n: number) => formatInt(n, locale);
  const delta = (current: number, previous: number) => relativeDelta(current, previous, locale, t("novo"));
  const items: Kpi[] = [
    {
      label: t("Matrículas"),
      value: int(kpis.totalEnrollments),
      icon: GraduationCap,
      note: t("{n} nos últimos 30 dias", { n: int(kpis.enrollmentsLast30d) }),
      delta: {
        ...delta(kpis.enrollmentsLast30d, kpis.enrollmentsPrev30d),
        period: t("vs. 30 dias anteriores"),
      },
    },
    {
      label: t("Alunos ativos (7 dias)"),
      value: int(kpis.activeStudents7d),
      icon: Users,
      delta: {
        ...delta(kpis.activeStudents7d, kpis.activeStudentsPrev7d),
        period: t("vs. semana anterior"),
      },
    },
    {
      label: t("Taxa de conclusão"),
      value: formatPct1(kpis.completionRate, locale),
      icon: TrendingUp,
      note: t("{n} de {total} matrículas concluídas", {
        n: int(kpis.completedEnrollments),
        total: int(kpis.totalEnrollments),
      }),
    },
    {
      label: t("Aulas concluídas"),
      value: int(kpis.lessonsCompleted),
      icon: BookOpenCheck,
      note: t("{n} nos últimos 30 dias", { n: int(kpis.lessonsCompletedLast30d) }),
      delta: {
        ...delta(kpis.lessonsCompletedLast30d, kpis.lessonsCompletedPrev30d),
        period: t("vs. 30 dias anteriores"),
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
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums md:text-3xl">
              {value}
            </p>
            <div className="mt-auto space-y-0.5 pt-2 text-xs">
              {delta && trend && TrendIcon && (
                <p className="flex flex-wrap items-center gap-x-1">
                  <span className={cn("inline-flex items-center gap-0.5 font-medium", trend.className)}>
                    <TrendIcon className="size-3.5" aria-hidden="true" />
                    <span className="tabular-nums">{delta.label}</span>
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
