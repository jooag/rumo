import { cn } from "@/lib/utils";

import { type TrackSlug, TRACKS } from "./tracks";

type PageHeaderProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Small label above the title (e.g. breadcrumb or section name). */
  eyebrow?: React.ReactNode;
  /** Buttons/links aligned to the right on desktop, below on mobile. */
  actions?: React.ReactNode;
  /** Tints the eyebrow and adds a subtle track wash. */
  track?: TrackSlug;
  className?: string;
};

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  track,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "flex flex-col gap-4 pb-6 sm:flex-row sm:items-end sm:justify-between md:pb-8",
        track && TRACKS[track].scope,
        className,
      )}
    >
      <div className="min-w-0 space-y-1.5">
        {eyebrow && (
          <p
            className={cn(
              "text-xs font-medium tracking-wide uppercase",
              track ? "text-track-strong" : "text-muted-foreground",
            )}
          >
            {eyebrow}
          </p>
        )}
        <h1>{title}</h1>
        {description && (
          <p className="max-w-2xl text-sm text-pretty text-muted-foreground md:text-base">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      )}
    </header>
  );
}
