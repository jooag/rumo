import { cn } from "@/lib/utils";

import { type TrackSlug, TRACKS } from "./tracks";

type TrackBadgeProps = {
  track: TrackSlug;
  size?: "sm" | "md";
  /** "soft" = tinted pill (default), "solid" = gradient pill. */
  variant?: "soft" | "solid";
  showIcon?: boolean;
  className?: string;
};

export function TrackBadge({
  track,
  size = "sm",
  variant = "soft",
  showIcon = true,
  className,
}: TrackBadgeProps) {
  const meta = TRACKS[track];
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        meta.scope,
        "inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap",
        size === "sm" ? "h-6 px-2.5 text-xs" : "h-7 px-3 text-sm",
        variant === "soft"
          ? "bg-track-soft text-track-strong ring-1 ring-track/20 ring-inset"
          : "bg-track-gradient text-white shadow-sm",
        className,
      )}
    >
      {showIcon && (
        <Icon className={size === "sm" ? "size-3" : "size-3.5"} aria-hidden="true" />
      )}
      {meta.name}
    </span>
  );
}
