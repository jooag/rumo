"use client";

import Link from "next/link";
import { useId } from "react";

import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

type LogoProps = {
  className?: string;
  /** Hide the wordmark and show only the mark. */
  markOnly?: boolean;
  /** Wrap in a link (default "/"). Pass null to render without a link. */
  href?: string | null;
  size?: "sm" | "md" | "lg";
};

const sizes = {
  sm: { mark: "size-7", text: "text-base" },
  md: { mark: "size-8", text: "text-lg" },
  lg: { mark: "size-10", text: "text-2xl" },
};

/** Three ascending bars — Flow, Focus, Mastery. */
export function LogoMark({ className }: { className?: string }) {
  // Unique gradient ids: several marks can be on the page (some inside display:none containers,
  // where duplicated ids would make the visible mark lose its fill).
  const uid = `logo-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient id={`${uid}-flow`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="var(--flow-to)" />
          <stop offset="1" stopColor="var(--flow-from)" />
        </linearGradient>
        <linearGradient id={`${uid}-focus`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="var(--focus-to)" />
          <stop offset="1" stopColor="var(--focus-from)" />
        </linearGradient>
        <linearGradient id={`${uid}-mastery`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="var(--mastery-to)" />
          <stop offset="1" stopColor="var(--mastery-from)" />
        </linearGradient>
      </defs>
      <rect x="3" y="17" width="7" height="12" rx="3.5" fill={`url(#${uid}-flow)`} />
      <rect x="12.5" y="10" width="7" height="19" rx="3.5" fill={`url(#${uid}-focus)`} />
      <rect x="22" y="3" width="7" height="26" rx="3.5" fill={`url(#${uid}-mastery)`} />
    </svg>
  );
}

export function Logo({ className, markOnly, href = "/", size = "md" }: LogoProps) {
  const t = useT();
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={sizes[size].mark} />
      {markOnly ? (
        <span className="sr-only">Rumo</span>
      ) : (
        <span className={cn("font-semibold tracking-tight whitespace-nowrap", sizes[size].text)}>
          Rumo
        </span>
      )}
    </span>
  );

  if (href === null) return content;
  return (
    <Link
      href={href}
      aria-label={t("Rumo — página inicial")}
      className="rounded-lg focus-visible:outline-offset-4"
    >
      {content}
    </Link>
  );
}
