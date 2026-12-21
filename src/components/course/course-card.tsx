import { ArrowRight, BookOpen, CheckCircle2, Clock3 } from "lucide-react";
import Link from "next/link";

import { TrackBadge } from "@/components/layout/track-badge";
import { getTrack } from "@/components/layout/tracks";
import { getLocale, getT } from "@/i18n/server";
import { cn } from "@/lib/utils";

import { formatDuration, plural, type Level } from "./labels";
import { LevelIndicator } from "./level-indicator";
import { ProgressBar } from "./progress-bar";

export type CourseCardData = {
  slug: string;
  title: string;
  summary: string;
  level: Level;
  positionInTrack: number;
  track: { slug: string; name: string };
  lessonCount: number;
  durationMin: number;
  progress: { enrolled: boolean; completedAt: Date | string | null; percent: number };
};

export async function CourseCard({ course, className }: { course: CourseCardData; className?: string }) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const track = getTrack(course.track.slug);
  const Icon = track.icon;
  const { enrolled, completedAt, percent } = course.progress;
  const done = Boolean(completedAt);

  return (
    <Link
      href={`/cursos/${course.slug}`}
      className={cn(
        track.scope,
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lifted focus-visible:-translate-y-0.5",
        className,
      )}
    >
      {/* Cover: track gradient with a faint grid and the track icon */}
      <div className="relative h-24 overflow-hidden bg-track-gradient sm:h-28">
        <div aria-hidden="true" className="absolute inset-0 bg-grid text-white opacity-40" />
        <div
          aria-hidden="true"
          className="absolute -right-6 -bottom-10 size-36 rounded-full bg-white/15 blur-2xl transition-transform duration-500 group-hover:scale-110"
        />
        <Icon
          aria-hidden="true"
          className="absolute right-4 bottom-3 size-14 text-white/25 transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-105"
          strokeWidth={1.5}
        />
        <span className="absolute top-3 left-4 rounded-full bg-black/15 px-2.5 py-1 font-mono text-[11px] font-medium text-white backdrop-blur-sm">
          {t("Curso {n}", { n: course.positionInTrack })}
        </span>
        {done && (
          <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-track-strong shadow-sm dark:bg-black/50 dark:text-white">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            {t("Concluído")}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TrackBadge track={track.slug} />
          <LevelIndicator level={course.level} />
        </div>
        <h3 className="mt-3 text-base leading-snug font-semibold tracking-tight text-balance group-hover:text-track-strong md:text-lg">
          {course.title}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-pretty text-muted-foreground">{course.summary}</p>

        <div className="mt-auto pt-5">
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="size-3.5" aria-hidden="true" />
              {plural(course.lessonCount, t("aula"), t("aulas"))}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="size-3.5" aria-hidden="true" />
              {formatDuration(course.durationMin, locale)}
            </span>
          </div>
          {enrolled ? (
            <div className="mt-3 flex h-[33px] items-center gap-3 border-t pt-3">
              <ProgressBar value={percent} size="sm" className="flex-1" label={t("Progresso em {course}", { course: course.title })} />
              <span className="font-mono text-xs font-medium tabular-nums">{percent}%</span>
            </div>
          ) : (
            <div className="mt-3 flex items-center justify-between border-t pt-3 text-sm">
              <span className="text-muted-foreground">{t("Não matriculado")}</span>
              <span className="inline-flex items-center gap-1 font-medium text-track-strong">
                {t("Ver curso")}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

export function CourseCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-soft" aria-hidden="true">
      <div className="h-24 skeleton-shimmer sm:h-28" />
      <div className="space-y-3 p-5">
        <div className="flex justify-between">
          <div className="h-6 w-16 rounded-full skeleton-shimmer" />
          <div className="h-4 w-20 rounded skeleton-shimmer" />
        </div>
        <div className="h-5 w-4/5 rounded skeleton-shimmer" />
        <div className="h-4 w-full rounded skeleton-shimmer" />
        <div className="h-4 w-2/3 rounded skeleton-shimmer" />
        <div className="h-2 w-full rounded-full pt-4 skeleton-shimmer" />
      </div>
    </div>
  );
}
