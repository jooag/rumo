import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { JourneySteps } from "@/components/course/journey";
import { formatDuration } from "@/components/course/labels";
import { EmptyState } from "@/components/layout/empty-state";
import { Stagger, StaggerItem } from "@/components/layout/motion";
import { PageHeader } from "@/components/layout/page-header";
import { ProgressRing } from "@/components/layout/progress-ring";
import { getTrack } from "@/components/layout/tracks";
import { getT } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { requirePageUser } from "@/server/auth/guards";
import { listTracks } from "@/server/services/catalog";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Trilhas") };
}
export const instant = false;

export default async function TrilhasPage() {
  const { user } = await requirePageUser();
  const [tracks, t] = await Promise.all([listTracks(user.id), getT()]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={t("Jornadas")}
        title={
          <>
            {t("Três trilhas,")} <span className="text-gradient-brand">{t("uma jornada")}</span>
          </>
        }
        description={t(
          "Comece no Flow, aprofunde no Focus e chegue ao Mastery. Cada trilha tem cursos em sequência — siga a ordem ou pule para o que você precisa.",
        )}
      />

      {tracks.length === 0 ? (
        <EmptyState
          title={t("Nenhuma trilha disponível")}
          description={t("As trilhas aparecerão aqui assim que forem publicadas.")}
        />
      ) : (
        <Stagger className="space-y-6" stagger={0.1}>
          {tracks.map((tr, i) => {
            const tk = getTrack(tr.slug);
            const Icon = tk.icon;
            const minutes = tr.courses.reduce((a, c) => a + c.durationMin, 0);
            const lessons = tr.courses.reduce((a, c) => a + c.lessonCount, 0);
            return (
              <StaggerItem key={tr.slug}>
                <section
                  aria-labelledby={`track-${tr.slug}`}
                  className={cn(tk.scope, "overflow-hidden rounded-3xl border bg-card shadow-soft lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]")}
                >
                  {/* Identity panel */}
                  <div className="relative isolate overflow-hidden bg-track-gradient p-6 text-white sm:p-8">
                    <div aria-hidden="true" className="absolute inset-0 -z-10 bg-grid opacity-30" />
                    <div aria-hidden="true" className="absolute -right-16 -bottom-20 -z-10 size-64 rounded-full bg-white/20 blur-3xl" />
                    <Icon aria-hidden="true" className="absolute -right-4 -bottom-6 -z-10 size-44 text-white/10" strokeWidth={1.25} />
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <span className="flex size-12 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur-sm">
                          <Icon className="size-6" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="font-mono text-xs text-white/75">
                            {t("Trilha {n} de {total}", { n: i + 1, total: tracks.length })}
                          </p>
                          <h2 id={`track-${tr.slug}`} className="text-2xl font-semibold tracking-tight">
                            {tr.name}
                          </h2>
                        </div>
                      </div>
                      <div className="rounded-full bg-white/95 p-1 text-neutral-900 shadow-lg dark:bg-neutral-950/80 dark:text-white">
                        <ProgressRing value={tr.percent} size={60} track={tk.slug} label={t("Progresso na trilha {name}", { name: tr.name })} />
                      </div>
                    </div>
                    <p className="mt-5 text-base font-medium text-balance text-white/95">{tr.tagline}</p>
                    <p className="mt-2 line-clamp-4 text-sm text-pretty text-white/80">{tr.description}</p>
                    <dl className="mt-6 grid grid-cols-3 gap-2 text-center">
                      {[
                        [t("Cursos"), `${tr.coursesCompleted}/${tr.courses.length}`],
                        [t("Aulas"), String(lessons)],
                        [t("Duração"), formatDuration(minutes)],
                      ].map(([k, v]) => (
                        <div key={k} className="rounded-xl bg-white/10 px-2 py-2.5 ring-1 ring-white/15 backdrop-blur-sm">
                          <dd className="font-mono text-sm font-semibold tabular-nums">{v}</dd>
                          <dt className="text-[11px] text-white/75">{k}</dt>
                        </div>
                      ))}
                    </dl>
                  </div>

                  {/* Ordered courses */}
                  <div className="flex flex-col p-3 sm:p-5">
                    <div className="flex items-center justify-between px-3 pt-2 pb-2">
                      <h3 className="text-sm font-semibold text-muted-foreground">
                        {tr.courses.length === 1
                          ? t("{n} curso em sequência", { n: tr.courses.length })
                          : t("{n} cursos em sequência", { n: tr.courses.length })}
                      </h3>
                    </div>
                    {tr.courses.length > 0 ? (
                      <JourneySteps courses={tr.courses} />
                    ) : (
                      <p className="px-3 py-6 text-sm text-muted-foreground">{t("Em breve, novos cursos nesta trilha.")}</p>
                    )}
                    <Link
                      href={`/trilhas/${tr.slug}`}
                      className="group mx-3 mt-auto inline-flex items-center gap-1 self-start pt-4 pb-2 text-sm font-medium text-track-strong"
                    >
                      {t("Ver jornada completa")}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </Link>
                  </div>
                </section>
              </StaggerItem>
            );
          })}
        </Stagger>
      )}
    </div>
  );
}
