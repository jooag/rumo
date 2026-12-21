"use client";

import { TrackBadge } from "@/components/layout/track-badge";
import { getTrack, type TrackSlug } from "@/components/layout/tracks";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useT } from "@/i18n/client";
import { COURSE_LEVELS, LEVEL_LABELS, TRACK_SLUGS } from "@/lib/admin-schemas";
import { cn } from "@/lib/utils";

const triggerCls = "h-11 w-full rounded-xl bg-card px-3.5 shadow-soft dark:bg-input/30";

export function TrackSelect({
  id,
  value,
  onChange,
  disabled,
  className,
}: {
  id?: string;
  value: TrackSlug;
  onChange: (v: TrackSlug) => void;
  disabled?: boolean;
  className?: string;
}) {
  const t = useT();
  return (
    <Select value={value} onValueChange={(v) => v && onChange(v as TrackSlug)} disabled={disabled}>
      <SelectTrigger id={id} className={cn(triggerCls, className)}>
        <SelectValue>{(v: string) => <TrackBadge track={getTrack(v).slug} />}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {TRACK_SLUGS.map((slug) => (
          <SelectItem key={slug} value={slug} className="py-1.5">
            <TrackBadge track={slug} />
            <span className="text-xs text-muted-foreground">{t(getTrack(slug).tagline)}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export type Level = (typeof COURSE_LEVELS)[number];

export function LevelSelect({
  id,
  value,
  onChange,
  disabled,
  className,
}: {
  id?: string;
  value: Level;
  onChange: (v: Level) => void;
  disabled?: boolean;
  className?: string;
}) {
  const t = useT();
  return (
    <Select value={value} onValueChange={(v) => v && onChange(v as Level)} disabled={disabled}>
      <SelectTrigger id={id} className={cn(triggerCls, className)}>
        <SelectValue>{(v: Level) => t(LEVEL_LABELS[v])}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {COURSE_LEVELS.map((l) => (
          <SelectItem key={l} value={l}>
            {t(LEVEL_LABELS[l])}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
