import { Clock3, PartyPopper } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";

import { AbandonmentTable } from "@/components/dashboard/abandonment-table";
import { ChartCard, ChartEmpty } from "@/components/dashboard/chart-card";
import { CompletionChart } from "@/components/dashboard/completion-chart";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { EnrollmentsChart } from "@/components/dashboard/enrollments-chart";
import { formatUpdatedAt } from "@/components/dashboard/format";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { RefreshButton } from "@/components/dashboard/refresh-button";
import { TrackDonut } from "@/components/dashboard/track-donut";
import { TrackFilter } from "@/components/dashboard/track-filter";
import { TrackLegend } from "@/components/dashboard/track-legend";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { TRACKS } from "@/components/layout/tracks";
import { getLocale, getT } from "@/i18n/server";
import { requirePageRole } from "@/server/auth/guards";
import { getDashboard, parseDashboardTrack } from "@/server/services/dashboard";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Dashboard") };
}
// Behind an auth-gated (blocking) layout: instant-navigation validation would render it without
// cookies and hit the login redirect, so it is opted out explicitly.
export const instant = false;

export default async function AdminDashboardPage({ searchParams }: PageProps<"/[lang]/admin">) {
  const t = await getT();
  return (
    <div className="space-y-4 md:space-y-6">
      <PageHeader
        eyebrow={t("Visão geral")}
        title={t("Dashboard")}
        description={t("Engajamento, progresso e pontos de abandono nas trilhas.")}
        className="pb-2 md:pb-2"
      />
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function DashboardContent({ searchParams }: { searchParams: PageProps<"/[lang]/admin">["searchParams"] }) {
  // Defense in depth: the layout already gates /admin, but every reader of protected data re-checks.
  await requirePageRole("admin");
  await connection();
  const [t, locale] = await Promise.all([getT(), getLocale()]);

  const { track: rawTrack } = await searchParams;
  const track = parseDashboardTrack(Array.isArray(rawTrack) ? rawTrack[0] : rawTrack);
  // Server component → service directly (no HTTP hop); same Redis-cached path as the API.
  const data = await getDashboard(track);
  const { kpis } = data;
  const hasEnrollments = kpis.totalEnrollments > 0;
  const kpiTitle = track
    ? t("Indicadores na trilha {name}", { name: TRACKS[track].name })
    : t("Indicadores em todas as trilhas");

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Toolbar: filter + freshness + refresh */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="overflow-x-auto">
          <TrackFilter active={track} />
        </div>
        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock3 className="size-3.5" aria-hidden="true" />
            <span>
              {t("Atualizado em")} <time dateTime={data.updatedAt}>{formatUpdatedAt(data.updatedAt, locale)}</time>
            </span>
          </p>
          <RefreshButton track={track} />
        </div>
      </div>

      <section aria-labelledby="kpi-title">
        <h2 id="kpi-title" className="sr-only">
          {kpiTitle}
        </h2>
        <KpiCards kpis={kpis} />
      </section>

      <div className="grid gap-4 md:gap-6 lg:grid-cols-5">
        <ChartCard
          id="chart-weekly"
          title={t("Matrículas por semana")}
          description={t("Últimas 12 semanas, com conclusões de curso")}
          className="lg:col-span-3"
        >
          {hasEnrollments ? (
            <EnrollmentsChart data={data.enrollmentsPerWeek} />
          ) : (
            <ChartEmpty message={t("Ainda não há matrículas para exibir.")} />
          )}
        </ChartCard>

        <ChartCard
          id="chart-tracks"
          title={t("Matrículas por trilha")}
          description={track ? t("Filtrado por trilha") : t("Distribuição entre as trilhas")}
          className="lg:col-span-2"
        >
          {hasEnrollments ? (
            <div className="flex h-full flex-col items-center justify-center gap-6 sm:flex-row lg:flex-col 2xl:flex-row">
              <div className="w-full max-w-52 shrink-0">
                <TrackDonut data={data.enrollmentsByTrack} />
              </div>
              <TrackLegend data={data.enrollmentsByTrack} />
            </div>
          ) : (
            <ChartEmpty message={t("Sem matrículas por trilha ainda.")} />
          )}
        </ChartCard>
      </div>

      <ChartCard
        id="chart-completion"
        title={t("Taxa de conclusão por curso")}
        description={t("Matrículas concluídas ÷ matrículas, por trilha")}
      >
        {data.completionByCourse.length > 0 ? (
          <CompletionChart data={data.completionByCourse} />
        ) : (
          <ChartEmpty message={t("Nenhum curso publicado.")} />
        )}
      </ChartCard>

      <ChartCard
        id="table-abandonment"
        title={t("Aulas com maior abandono")}
        description={t("Onde o progresso parou, sem atividade há mais de 14 dias e curso não concluído")}
      >
        {data.abandonment.length > 0 ? (
          <AbandonmentTable rows={data.abandonment} />
        ) : (
          <EmptyState
            icon={PartyPopper}
            title={t("Nenhum abandono detectado")}
            description={t("Todos os alunos com cursos em andamento tiveram atividade nos últimos 14 dias.")}
            className="py-8 md:py-10"
          />
        )}
      </ChartCard>
    </div>
  );
}
