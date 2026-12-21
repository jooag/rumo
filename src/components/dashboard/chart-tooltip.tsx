"use client";

type Row = { color: string; label: string; value: string };

/** Tooltip panel styled with the app tokens (Recharts' default is unstyled for dark mode). */
export function TooltipPanel({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <div className="min-w-36 rounded-xl border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg">
      <p className="mb-1.5 font-medium">{title}</p>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span aria-hidden="true" className="size-2 rounded-full" style={{ background: r.color }} />
              {r.label}
            </span>
            <span className="font-mono font-medium tabular-nums">{r.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
