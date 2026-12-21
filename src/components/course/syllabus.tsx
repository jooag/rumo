import { Check, Lock } from "lucide-react";
import Link from "next/link";

import { getLocale, getT } from "@/i18n/server";
import { makeT, type T } from "@/i18n/translate";
import { cn } from "@/lib/utils";

import { formatDuration, LESSON_TYPE, lessonTypeLabel, plural } from "./labels";

export type SyllabusLessonData = {
  id: string;
  title: string;
  type: "text" | "video";
  durationMin: number;
  aiSummary?: string | null;
  index: number;
  status: "started" | "completed" | null;
};
export type SyllabusModuleData = { id: string; title: string; position: number; lessons: SyllabusLessonData[] };

function StatusDot({
  t,
  status,
  current,
  index,
}: {
  t: T;
  status: SyllabusLessonData["status"];
  current?: boolean;
  index: number;
}) {
  if (status === "completed") {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-track-gradient text-white shadow-sm">
        <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
        <span className="sr-only">{t("Concluída")}</span>
      </span>
    );
  }
  return (
    <span
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-medium tabular-nums",
        current
          ? "border-track bg-track-soft text-track-strong ring-4 ring-track/15"
          : status === "started"
            ? "border-track/60 border-dashed text-track-strong"
            : "text-muted-foreground",
      )}
    >
      {index + 1}
      {status === "started" && <span className="sr-only"> {t("(em andamento)")}</span>}
    </span>
  );
}

/**
 * Course syllabus (modules → lessons). `variant="full"` for the course page
 * (summaries, durations), `"compact"` for the lesson sidebar/sheet.
 * Lessons link to the player only when `canAccess`.
 */
export async function Syllabus({
  courseSlug,
  modules,
  canAccess,
  currentLessonId,
  variant = "full",
}: {
  courseSlug: string;
  modules: SyllabusModuleData[];
  canAccess: boolean;
  currentLessonId?: string;
  variant?: "full" | "compact";
}) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const compact = variant === "compact";
  return (
    <ol className={cn(compact ? "space-y-5" : "space-y-4")}>
      {modules.map((m) => {
        const done = m.lessons.filter((l) => l.status === "completed").length;
        const minutes = m.lessons.reduce((a, l) => a + l.durationMin, 0);
        return (
          <li
            key={m.id}
            className={cn(!compact && "overflow-hidden rounded-2xl border bg-card shadow-soft")}
            aria-labelledby={`mod-${m.id}`}
          >
            <div
              className={cn(
                "flex items-baseline justify-between gap-3",
                compact ? "mb-2 px-2" : "border-b bg-muted/30 px-4 py-3 sm:px-5",
              )}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-medium tracking-wide text-track-strong uppercase">
                  {t("Módulo {n}", { n: m.position })}
                </p>
                <h3 id={`mod-${m.id}`} className={cn("font-semibold tracking-tight", compact ? "text-sm" : "text-base")}>
                  {m.title}
                </h3>
              </div>
              <p className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                {done}/{m.lessons.length}
                {!compact && <span className="hidden sm:inline"> · {formatDuration(minutes, locale)}</span>}
              </p>
            </div>
            <ol className={cn(!compact && "divide-y")}>
              {m.lessons.map((l) => {
                const current = l.id === currentLessonId;
                const TypeIcon = LESSON_TYPE[l.type].icon;
                const inner = (
                  <>
                    <StatusDot t={t} status={l.status} current={current} index={l.index} />
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block leading-snug",
                          compact ? "text-sm" : "text-sm font-medium sm:text-[15px]",
                          current && "font-semibold text-track-strong",
                        )}
                      >
                        {l.title}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <TypeIcon className="size-3.5" aria-hidden="true" />
                        {lessonTypeLabel(t, l.type)} · {l.durationMin} min
                      </span>
                      {!compact && l.aiSummary && (
                        <span className="mt-1.5 line-clamp-2 block text-xs leading-relaxed text-pretty text-muted-foreground/90">
                          {l.aiSummary}
                        </span>
                      )}
                    </span>
                    {!canAccess && <Lock className="mt-1 size-3.5 shrink-0 text-muted-foreground/60" aria-hidden="true" />}
                  </>
                );
                const cls = cn(
                  "flex items-start gap-3 transition-colors",
                  compact ? "rounded-xl px-2 py-2" : "px-4 py-3.5 sm:px-5",
                  current && (compact ? "bg-track-soft" : "bg-track-soft/50"),
                );
                return (
                  <li key={l.id}>
                    {canAccess ? (
                      <Link
                        href={`/cursos/${courseSlug}/aulas/${l.id}`}
                        aria-current={current ? "page" : undefined}
                        className={cn(cls, !current && "hover:bg-muted/60")}
                      >
                        {inner}
                      </Link>
                    ) : (
                      <div className={cls}>{inner}</div>
                    )}
                  </li>
                );
              })}
            </ol>
          </li>
        );
      })}
    </ol>
  );
}

/** `t` translates the module count label; omitted = Portuguese (old callers). */
export function syllabusTotals(modules: SyllabusModuleData[], t: T = makeT("pt")) {
  const lessons = modules.flatMap((m) => m.lessons);
  return {
    lessons: lessons.length,
    video: lessons.filter((l) => l.type === "video").length,
    text: lessons.filter((l) => l.type === "text").length,
    label: plural(modules.length, t("módulo"), t("módulos")),
  };
}
