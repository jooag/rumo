"use client";

import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

export type NavItem = {
  href: string;
  /** pt-BR source text; translated with t() at render. */
  label: string;
  icon: LucideIcon;
  /** Match only the exact path (e.g. "/admin" should not stay active on "/admin/cursos"). */
  exact?: boolean;
};

export function isActivePath(pathname: string, item: Pick<NavItem, "href" | "exact">) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function SkipLink() {
  const t = useT();
  return (
    <a
      href="#conteudo"
      className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
    >
      {t("Pular para o conteúdo")}
    </a>
  );
}

/** Vertical nav. Collapses to icons at md and expands with labels at lg. `label` and item labels are pt source text. */
export function SidebarNav({ items, label }: { items: NavItem[]; label: string }) {
  const pathname = usePathname();
  const t = useT();
  return (
    <nav aria-label={t(label)} className="flex flex-col gap-1 px-3">
      {items.map((item) => {
        const active = isActivePath(pathname, item);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            title={t(item.label)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative isolate flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors md:justify-center lg:justify-start",
              active
                ? "text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
            )}
          >
            {active && (
              <motion.span
                layoutId={`sidebar-active-${label}`}
                aria-hidden="true"
                className="absolute inset-0 -z-10 rounded-xl bg-sidebar-accent shadow-soft ring-1 ring-foreground/5"
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
            <Icon
              aria-hidden="true"
              className={cn(
                "relative size-[18px] shrink-0 transition-colors",
                active && "text-sidebar-primary",
              )}
            />
            <span className="relative md:sr-only lg:not-sr-only">{t(item.label)}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Fixed bottom tab bar for mobile. `extra` renders after the links (e.g. a Perfil sheet trigger). */
export function BottomNav({
  items,
  label,
  extra,
}: {
  items: NavItem[];
  label: string;
  extra?: React.ReactNode;
}) {
  const pathname = usePathname();
  const t = useT();
  const count = items.length + (extra ? 1 : 0);
  return (
    <nav
      aria-label={t(label)}
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl supports-backdrop-filter:bg-background/70 md:hidden"
    >
      <ul
        className="mx-auto grid h-16 max-w-md"
        style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const active = isActivePath(pathname, item);
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {active && (
                  <motion.span
                    layoutId={`bottom-active-${label}`}
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-gradient-brand"
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  />
                )}
                <Icon
                  aria-hidden="true"
                  className={cn("size-5", active && "text-sidebar-primary")}
                  strokeWidth={active ? 2.25 : 1.75}
                />
                {t(item.label)}
              </Link>
            </li>
          );
        })}
        {extra && <li className="flex">{extra}</li>}
      </ul>
    </nav>
  );
}

/** Shared frame: sidebar (md+), sticky mobile top bar, main content area. */
export function ShellFrame({
  sidebar,
  topBarEnd,
  bottomNav,
  logo,
  children,
}: {
  sidebar: React.ReactNode;
  topBarEnd: React.ReactNode;
  bottomNav?: React.ReactNode;
  logo: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background">
      <SkipLink />
      <aside className="fixed inset-y-0 left-0 z-30 hidden flex-col border-r bg-sidebar md:flex md:w-[4.5rem] lg:w-64">
        {sidebar}
      </aside>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/80 px-4 backdrop-blur-xl md:hidden">
        {logo}
        <div className="flex items-center gap-1">{topBarEnd}</div>
      </header>
      <main
        id="conteudo"
        tabIndex={-1}
        className="outline-none md:pl-[4.5rem] lg:pl-64"
      >
        <div className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 sm:px-6 md:px-8 md:pt-10 md:pb-12">
          {children}
        </div>
      </main>
      {bottomNav}
    </div>
  );
}
