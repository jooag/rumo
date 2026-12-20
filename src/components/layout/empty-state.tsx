import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";

import { cn } from "@/lib/utils";

import { type TrackSlug, TRACKS } from "./tracks";

type EmptyStateProps = {
  icon?: LucideIcon;
  title: string;
  description?: React.ReactNode;
  /** Usually a Button or Link. */
  action?: React.ReactNode;
  track?: TrackSlug;
  className?: string;
};

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  track,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card/50 px-6 py-12 text-center md:py-16",
        track && TRACKS[track].scope,
        className,
      )}
    >
      <div className="relative mb-5">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 scale-150 rounded-full bg-track-soft blur-xl"
        />
        <div className="flex size-12 items-center justify-center rounded-2xl bg-track-soft text-track-strong ring-1 ring-foreground/5">
          <Icon className="size-6" aria-hidden="true" />
        </div>
      </div>
      <h2 className="text-base font-semibold md:text-lg">{title}</h2>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm text-pretty text-muted-foreground">
          {description}
        </p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
