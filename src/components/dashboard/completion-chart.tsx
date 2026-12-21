import { TrackBadge } from "@/components/layout/track-badge";
import { TRACK_ORDER, TRACKS } from "@/components/layout/tracks";
import { cn } from "@/lib/utils";
import { getLocale, getT } from "@/i18n/server";
import type { CourseCompletion } from "@/server/services/dashboard";

import { formatInt, formatPct } from "./format";

/**
 * Completion rate per course as horizontal bars, grouped in one column per track (track-colored).
 * Plain HTML/CSS instead of an SVG chart: long course titles wrap naturally and it stays
 * readable at 375px. Every bar has a text value, so color is never the only carrier of meaning.
 */
export async function CompletionChart({ data }: { data: CourseCompletion[] }) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const groups = TRACK_ORDER.map((slug) => ({
    slug,
    courses: data.filter((c) => c.track === slug),
  })).filter((g) => g.courses.length > 0);

  return (
    <div className={cn("grid gap-6 md:gap-8", groups.length > 1 && "lg:grid-cols-3")}>
      {groups.map(({ slug, courses }) => (
        <div key={slug} className={cn(TRACKS[slug].scope, "space-y-4")}>
          <TrackBadge track={slug} />
          <ul className="space-y-4">
            {courses.map((c) => (
              <li key={c.courseId} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 text-sm text-pretty">{c.title}</span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {formatPct(c.completionRate, locale)}
                  </span>
                </div>
                <div
                  role="meter"
                  aria-label={t("Conclusão de {title}", { title: c.title })}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(c.completionRate * 100)}
                  className="h-2 overflow-hidden rounded-full bg-track-soft"
                >
                  <div
                    className="h-full rounded-full bg-track-gradient transition-[width] duration-700"
                    style={{ width: `${Math.min(c.completionRate, 1) * 100}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {t("{n} de {total} matrículas", { n: formatInt(c.completed, locale), total: formatInt(c.enrollments, locale) })}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
