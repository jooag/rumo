"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "motion/react";

import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

import { type TrackSlug, TRACKS } from "./tracks";

type ProgressRingProps = {
  /** 0–100 */
  value: number;
  /** Diameter in px. */
  size?: number;
  strokeWidth?: number;
  track?: TrackSlug;
  /** Accessible label, e.g. "Progresso na trilha Flow". */
  label?: string;
  /** Show the percentage in the centre (default true when size >= 48). */
  showValue?: boolean;
  /** Custom centre content (overrides the percentage). */
  children?: React.ReactNode;
  className?: string;
};

export function ProgressRing({
  value,
  size = 64,
  strokeWidth,
  track,
  label,
  showValue,
  children,
  className,
}: ProgressRingProps) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const stroke = strokeWidth ?? Math.max(4, Math.round(size / 10));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const gradientId = `ring-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const withValue = showValue ?? size >= 48;
  // MotionConfig reducedMotion="user" only skips transforms; the dash offset must be handled here.
  const reduceMotion = useReducedMotion();
  const t = useT();
  const offset = c - (pct / 100) * c;

  return (
    <div
      role="progressbar"
      aria-label={label ?? t("Progresso")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center",
        track && TRACKS[track].scope,
        className,
      )}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--track-from, var(--primary))" />
            <stop offset="1" stopColor="var(--track-to, var(--primary))" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          style={{ stroke: "color-mix(in oklch, var(--track, var(--muted-foreground)) 16%, transparent)" }}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: offset }}
          transition={
            reduceMotion ? { duration: 0 } : { duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.1 }
          }
        />
      </svg>
      {(children || withValue) && (
        <span
          className="absolute inset-0 flex items-center justify-center font-mono font-semibold tabular-nums"
          style={{ fontSize: Math.max(10, size * 0.22) }}
        >
          {children ?? `${pct}%`}
        </span>
      )}
    </div>
  );
}
