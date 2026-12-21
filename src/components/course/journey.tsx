import { ArrowRight, BookOpen, Check, Clock3, PlayCircle } from "lucide-react";
import Link from "next/link";

import { getLocale, getT } from "@/i18n/server";
import type { T } from "@/i18n/translate";
import { cn } from "@/lib/utils";

import type { CourseCardData } from "./course-card";
import { formatDuration, plural } from "./labels";
import { LevelIndicator } from "./level-indicator";
import { ProgressBar } from "./progress-bar";

type State = "done" | "active" | "todo";

function stateOf(c: CourseCardData): State {
  if (c.progress.completedAt) return "done";
  if (c.progress.enrolled) return "active";
  return "todo";
}

function stateLabel(t: T, state: State): string {
  return state === "done" ? t("Concluído") : state === "active" ? t("Em andamento") : t("Não iniciado");
}

function Node({ state, n, size = "sm" }: { state: State; n: number; size?: "sm" | "lg" }) {
  const dim = size === "lg" ? "size-11 text-sm" : "size-8 text-xs";
  if (state === "done") {
    return (
      <span className={cn(dim, "relative z-10 flex shrink-0 items-center justify-center rounded-full bg-track-gradient text-white shadow-glow")}>
        <Check className={size === "lg" ? "size-5" : "size-4"} strokeWidth={3} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span
      className={cn(
        dim,
        "relative z-10 flex shrink-0 items-center justify-center rounded-full border-2 bg-card font-mono font-semibold tabular-nums",
        state === "active" ? "border-track text-track-strong ring-4 ring-track/15" : "border-border text-muted-foreground",
      )}
    >
      {n}
    </span>
  );
}

/** Compact ordered list of a track's courses (used on /trilhas). */
export async function JourneySteps({ courses }: { courses: CourseCardData[] }) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  return (
    <ol className="relative space-y-1">
      {courses.map((c, i) => {
        const state = stateOf(c);
        return (
          <li key={c.slug} className="relative">
            {i < courses.length - 1 && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-10 bottom-[-6px] left-[27px] w-0.5 rounded-full",
                  state === "done" ? "bg-track/60" : "bg-border",
                )}
              />
            )}
            <Link
              href={`/cursos/${c.slug}`}
              className="group flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-muted/60"
            >
              <Node state={state} n={i + 1} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm leading-snug font-semibold group-hover:text-track-strong sm:text-[15px]">
                  {c.title}
                </span>
                <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <LevelIndicator level={c.level} />
                  <span>{plural(c.lessonCount, t("aula"), t("aulas"))}</span>
                  <span>{formatDuration(c.durationMin, locale)}</span>
                </span>
                {state === "active" && (
                  <span className="mt-2 flex items-center gap-2">
                    <ProgressBar value={c.progress.percent} size="sm" className="max-w-48 flex-1" label={t("Progresso em {course}", { course: c.title })} />
                    <span className="font-mono text-[11px] tabular-nums">{c.progress.percent}%</span>
                  </span>
                )}
              </span>
              <span className="sr-only">{stateLabel(t, state)}</span>
              <ArrowRight
                className="mt-1.5 size-4 shrink-0 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100"
                aria-hidden="true"
              />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/** Detailed vertical path of a track's courses (used on /trilhas/[slug]). */
export async function JourneyTimeline({ courses }: { courses: CourseCardData[] }) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  // The first course not yet completed is the suggested "next step".
  const nextIdx = courses.findIndex((c) => !c.progress.completedAt);
  return (
    <ol className="relative">
      {courses.map((c, i) => {
        const state = stateOf(c);
        const isNext = i === nextIdx;
        return (
          <li key={c.slug} className="relative flex gap-4 pb-6 last:pb-0 sm:gap-6">
            {i < courses.length - 1 && (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-12 bottom-1 left-[21px] w-0.5 rounded-full",
                  state === "done" ? "bg-track-gradient" : "bg-[repeating-linear-gradient(to_bottom,var(--border)_0_6px,transparent_6px_12px)]",
                )}
              />
            )}
            <div className="pt-4">
              <Node state={state} n={i + 1} size="lg" />
            </div>
            <Link
              href={`/cursos/${c.slug}`}
              className={cn(
                "group min-w-0 flex-1 rounded-2xl border bg-card p-5 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lifted sm:p-6",
                isNext && "ring-2 ring-track/30",
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-medium text-muted-foreground">{t("Etapa {n}", { n: i + 1 })}</span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-medium",
                    state === "done" && "bg-track-soft text-track-strong",
                    state === "active" && "bg-track-gradient text-white",
                    state === "todo" && "bg-muted text-muted-foreground",
                  )}
                >
                  {stateLabel(t, state)}
                </span>
                {isNext && state === "todo" && (
                  <span className="rounded-full border border-track/30 px-2 py-0.5 text-[11px] font-medium text-track-strong">
                    {t("Próximo passo")}
                  </span>
                )}
              </div>
              <h3 className="mt-2 text-lg font-semibold tracking-tight text-balance group-hover:text-track-strong">
                {c.title}
              </h3>
              <p className="mt-1 text-sm text-pretty text-muted-foreground">{c.summary}</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                <LevelIndicator level={c.level} />
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="size-3.5" aria-hidden="true" />
                  {plural(c.lessonCount, t("aula"), t("aulas"))}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="size-3.5" aria-hidden="true" />
                  {formatDuration(c.durationMin, locale)}
                </span>
              </div>
              <div className="mt-4 flex items-center gap-3 border-t pt-4">
                {c.progress.enrolled ? (
                  <>
                    <ProgressBar value={c.progress.percent} size="sm" className="flex-1" label={t("Progresso em {course}", { course: c.title })} />
                    <span className="font-mono text-xs font-medium tabular-nums">{c.progress.percent}%</span>
                  </>
                ) : (
                  <span className="flex-1 text-sm text-muted-foreground">{t("Matrícula gratuita")}</span>
                )}
                <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-track-strong">
                  {state === "done" ? t("Revisar") : state === "active" ? (
                    <>
                      <PlayCircle className="size-4" aria-hidden="true" />
                      {t("Continuar")}
                    </>
                  ) : (
                    t("Ver curso")
                  )}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
