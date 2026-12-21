"use client";

import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

export function StatusBadge({ status, className }: { status: "draft" | "published"; className?: string }) {
  const t = useT();
  const published = status === "published";
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        published
          ? "bg-success/10 text-success ring-success/25"
          : "bg-muted text-muted-foreground ring-foreground/10",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 rounded-full", published ? "bg-success" : "bg-muted-foreground/60")}
      />
      {published ? t("Publicado") : t("Rascunho")}
    </span>
  );
}
