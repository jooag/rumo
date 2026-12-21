import { getT } from "@/i18n/server";
import { cn } from "@/lib/utils";

/** Track-tinted linear progress bar. Put a track scope class on a parent. Pass `label` already translated. */
export async function ProgressBar({
  value,
  label,
  className,
  size = "md",
}: {
  value: number;
  label?: string;
  className?: string;
  size?: "sm" | "md";
}) {
  const t = await getT();
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label ?? t("Progresso")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={cn("overflow-hidden rounded-full bg-track-soft", size === "sm" ? "h-1.5" : "h-2", className)}
    >
      <div
        className="h-full rounded-full bg-track-gradient transition-[width] duration-700 ease-out"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
