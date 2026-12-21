import { cn } from "@/lib/utils";

type ChartCardProps = {
  id: string;
  title: string;
  description?: string;
  /** Right side of the header (legend, badge…). */
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
};

/** Card shell shared by every dashboard panel (keeps headings/aria consistent). */
export function ChartCard({ id, title, description, aside, className, children }: ChartCardProps) {
  return (
    <section
      aria-labelledby={id}
      className={cn("flex min-w-0 flex-col rounded-2xl border bg-card p-4 shadow-soft md:p-5", className)}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2 md:mb-5">
        <div className="min-w-0 space-y-0.5">
          <h2 id={id} className="text-base font-semibold">
            {title}
          </h2>
          {description && <p className="text-xs text-muted-foreground md:text-sm">{description}</p>}
        </div>
        {aside}
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  );
}

/** Compact empty state that fits inside a chart card. */
export function ChartEmpty({ message }: { message: string }) {
  return (
    <div className="flex h-full min-h-40 items-center justify-center rounded-xl border border-dashed bg-muted/30 px-4 text-center text-sm text-muted-foreground">
      {message}
    </div>
  );
}
