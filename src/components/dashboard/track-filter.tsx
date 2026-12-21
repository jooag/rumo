import Link from "next/link";

import { TRACK_ORDER, TRACKS } from "@/components/layout/tracks";
import { getT } from "@/i18n/server";
import { cn } from "@/lib/utils";

/** Segmented control (plain links → URL is the state, works without JS). */
export async function TrackFilter({ active }: { active: string | null }) {
  const t = await getT();
  const options = [
    { slug: null, label: t("Todas") },
    ...TRACK_ORDER.map((s) => ({ slug: s, label: TRACKS[s].name })),
  ];
  return (
    <nav aria-label={t("Filtrar por trilha")} className="inline-flex rounded-xl border bg-muted/50 p-1">
      {options.map(({ slug, label }) => {
        const selected = slug === active;
        const Icon = slug ? TRACKS[slug].icon : null;
        return (
          <Link
            key={slug ?? "all"}
            href={slug ? `/admin?track=${slug}` : "/admin"}
            scroll={false}
            aria-current={selected ? "page" : undefined}
            className={cn(
              slug && TRACKS[slug].scope,
              "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60 sm:px-3 sm:text-sm",
              selected
                ? "bg-card text-foreground shadow-sm ring-1 ring-foreground/10"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {Icon && <Icon className={cn("size-3.5", selected && "text-track")} aria-hidden="true" />}
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
