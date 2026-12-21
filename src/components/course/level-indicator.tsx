import { getT } from "@/i18n/server";
import { cn } from "@/lib/utils";

import { LEVEL_BARS, levelLabel, type Level } from "./labels";

/** "▮▮▯ Intermediário" — signal-bars level indicator. */
export async function LevelIndicator({ level, className }: { level: Level; className?: string }) {
  const t = await getT();
  const bars = LEVEL_BARS[level];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground", className)}>
      <span aria-hidden="true" className="flex items-end gap-[2px]">
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn("w-[3px] rounded-full", i <= bars ? "bg-track" : "bg-foreground/15")}
            style={{ height: 4 + i * 3 }}
          />
        ))}
      </span>
      {levelLabel(t, level)}
    </span>
  );
}
