import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TrackBadge } from "@/components/layout/track-badge";
import { TRACKS } from "@/components/layout/tracks";
import { cn } from "@/lib/utils";
import type { AbandonmentRow } from "@/server/services/dashboard";

import { formatInt, formatPct } from "./format";

/** Top-10 abandonment points. ≥ lg: table; below: stacked list (no horizontal scrolling). */
export function AbandonmentTable({ rows }: { rows: AbandonmentRow[] }) {
  return (
    <>
      {/* ≥ lg: table */}
      <div className="hidden lg:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-10 text-muted-foreground">#</TableHead>
              <TableHead>Aula</TableHead>
              <TableHead>Curso</TableHead>
              <TableHead className="text-right">Alunos</TableHead>
              <TableHead className="w-44">% do curso</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={r.lessonId}>
                <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                  {i + 1}
                </TableCell>
                <TableCell className="max-w-72 whitespace-normal">
                  <p className="font-medium text-pretty">{r.lessonTitle}</p>
                  <p className="text-xs text-muted-foreground">Aula {r.lessonNumber}</p>
                </TableCell>
                <TableCell className="max-w-64 whitespace-normal">
                  <div className="flex flex-col items-start gap-1">
                    <span className="text-sm text-pretty">{r.courseTitle}</span>
                    <TrackBadge track={r.track} />
                  </div>
                </TableCell>
                <TableCell className="text-right font-mono font-semibold tabular-nums">
                  {formatInt(r.abandoned)}
                </TableCell>
                <TableCell>
                  <RateBar row={r} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* < lg: list */}
      <ol className="divide-y lg:hidden">
        {rows.map((r, i) => (
          <li key={r.lessonId} className="flex gap-3 py-3 first:pt-0 last:pb-0">
            <span className="w-5 shrink-0 pt-0.5 font-mono text-xs text-muted-foreground tabular-nums">
              {i + 1}
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-sm font-medium text-pretty">{r.lessonTitle}</p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <TrackBadge track={r.track} />
                <span className="text-pretty">
                  {r.courseTitle} · Aula {r.lessonNumber}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-semibold tabular-nums">
                  {formatInt(r.abandoned)}{" "}
                  <span className="font-sans text-xs font-normal text-muted-foreground">alunos</span>
                </span>
                <RateBar row={r} className="flex-1" />
              </div>
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

function RateBar({ row, className }: { row: AbandonmentRow; className?: string }) {
  return (
    <div
      className={cn(TRACKS[row.track].scope, "flex items-center gap-2", className)}
      title={`${formatInt(row.abandoned)} de ${formatInt(row.courseEnrollments)} matrículas`}
    >
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-track-soft">
        <div className="h-full rounded-full bg-track" style={{ width: `${Math.min(row.rate, 1) * 100}%` }} />
      </div>
      <span className="w-10 text-right font-mono text-xs tabular-nums">{formatPct(row.rate)}</span>
    </div>
  );
}
