import { ArrowRight, BookOpen, Clock3, GraduationCap } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { JourneyTimeline } from "@/components/course/journey";
import { formatDuration } from "@/components/course/labels";
import { EmptyState } from "@/components/layout/empty-state";
import { FadeIn } from "@/components/layout/motion";
import { ProgressRing } from "@/components/layout/progress-ring";
import { getTrack, isTrackSlug, TRACK_ORDER, TRACKS } from "@/components/layout/tracks";
import { getT } from "@/i18n/server";
import { cn } from "@/lib/utils";
import { requirePageUser } from "@/server/auth/guards";
import { getTrackBySlug } from "@/server/services/catalog";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[lang]/trilhas/[slug]">): Promise<Metadata> {
  const [{ slug }, t] = await Promise.all([params, getT()]);
  return { title: isTrackSlug(slug) ? t("Trilha {name}", { name: TRACKS[slug].name }) : t("Trilha") };
}

export default async function TrackPage({ params }: PageProps<"/[lang]/trilhas/[slug]">) {
  const [{ slug }, { user }] = await Promise.all([params, requirePageUser()]);
  if (!/^[a-z0-9-]{1,40}$/.test(slug)) notFound();
  const [track, t] = await Promise.all([getTrackBySlug(user.id, slug), getT()]);
  if (!track) notFound();

  const tk = getTrack(track.slug);
  const Icon = tk.icon;
  const lessons = track.courses.reduce((a, c) => a + c.lessonCount, 0);
  const minutes = track.courses.reduce((a, c) => a + c.durationMin, 0);
  const others = TRACK_ORDER.filter((s) => s !== tk.slug);

  return (
    <div className={cn(tk.scope, "space-y-10")}>
      <nav aria-label={t("Trilha de navegação")} className="text-sm text-muted-foreground">
        <Link href="/trilhas" className="hover:text-foreground">
          ← {t("Todas as trilhas")}
        </Link>
      </nav>

      <FadeIn>
        <section className="relative isolate overflow-hidden rounded-3xl bg-track-gradient p-6 text-white shadow-lifted sm:p-10">
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-grid opacity-25" />
          <div aria-hidden="true" className="absolute -top-24 -left-24 -z-10 size-80 rounded-full bg-white/20 blur-3xl" />
          <Icon aria-hidden="true" className="absolute -right-8 -bottom-10 -z-10 size-64 text-white/10" strokeWidth={1.1} />
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl space-y-4">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium ring-1 ring-white/25 backdrop-blur-sm">
                <Icon className="size-3.5" aria-hidden="true" />
                {t("Trilha {n} de {total}", { n: track.position, total: 3 })}
              </span>
              <h1 className="text-white">{t("Trilha {name}", { name: track.name })}</h1>
              <p className="text-lg font-medium text-balance text-white/95">{track.tagline}</p>
              <p className="text-sm text-pretty text-white/80 md:text-base">{track.description}</p>
              <ul className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-sm text-white/90">
                <li className="inline-flex items-center gap-1.5">
                  <GraduationCap className="size-4" aria-hidden="true" />
                  {track.courses.length === 1
                    ? t("{n} curso", { n: track.courses.length })
                    : t("{n} cursos", { n: track.courses.length })}
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <BookOpen className="size-4" aria-hidden="true" />
                  {lessons === 1 ? t("{n} aula", { n: lessons }) : t("{n} aulas", { n: lessons })}
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Clock3 className="size-4" aria-hidden="true" />
                  {formatDuration(minutes)}
                </li>
              </ul>
            </div>
            <div className="flex items-center gap-4 self-start rounded-2xl bg-white/95 p-4 text-neutral-900 shadow-lg md:self-auto dark:bg-neutral-950/85 dark:text-white">
              <ProgressRing value={track.percent} size={80} track={tk.slug} label={t("Progresso na trilha {name}", { name: track.name })} />
              <div>
                <p className="text-sm font-semibold">{t("Seu progresso")}</p>
                <p className="text-sm text-neutral-600 dark:text-neutral-300">
                  {t("{done} de {total} cursos concluídos", { done: track.coursesCompleted, total: track.courses.length })}
                </p>
              </div>
            </div>
          </div>
        </section>
      </FadeIn>

      <section aria-labelledby="percurso" className="space-y-5">
        <div>
          <h2 id="percurso">{t("O percurso")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Os cursos foram pensados nesta ordem — cada um prepara o próximo.")}
          </p>
        </div>
        {track.courses.length > 0 ? (
          <JourneyTimeline courses={track.courses} />
        ) : (
          <EmptyState
            track={tk.slug}
            title={t("Cursos em breve")}
            description={t("Esta trilha ainda não tem cursos publicados.")}
          />
        )}
      </section>

      <section aria-labelledby="outras" className="space-y-4">
        <h2 id="outras">{t("Outras trilhas")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {others.map((s) => {
            const o = TRACKS[s];
            const OIcon = o.icon;
            return (
              <Link
                key={s}
                href={`/trilhas/${s}`}
                className={cn(o.scope, "group flex items-center gap-4 rounded-2xl border bg-card p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-lifted")}
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-track-gradient text-white shadow-glow">
                  <OIcon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{o.name}</span>
                  <span className="block truncate text-sm text-muted-foreground">{t(o.tagline)}</span>
                </span>
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
