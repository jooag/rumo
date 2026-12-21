import { getTrack } from "@/components/layout/tracks";
import { getLocale } from "@/i18n/server";
import type { TrackEnrollments } from "@/server/services/dashboard";

import { formatInt, formatPct, TRACK_COLOR } from "./format";

/** Legend + values for the track donut (identity never relies on color alone). */
export async function TrackLegend({ data }: { data: TrackEnrollments[] }) {
  const locale = await getLocale();
  return (
    <ul className="w-full space-y-2.5">
      {data.map((t) => {
        const Icon = getTrack(t.track).icon;
        return (
          <li key={t.track} className="flex items-center gap-2.5 text-sm">
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: TRACK_COLOR[t.track] }}
            />
            <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="flex-1 truncate">{t.name}</span>
            <span className="font-medium tabular-nums">{formatInt(t.enrollments, locale)}</span>
            <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
              {formatPct(t.share, locale)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
