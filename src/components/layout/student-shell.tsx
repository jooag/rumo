"use client";

import { Award, BookOpen, House, Route, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useT } from "@/i18n/client";

import { LocaleToggle } from "./locale-switcher";
import { Logo } from "./logo";
import { BottomNav, ShellFrame, SidebarNav, isActivePath, type NavItem } from "./nav";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";
import { GuestBanner } from "./guest-banner";
import type { ShellUser } from "./types";

const desktopItems: NavItem[] = [
  { href: "/inicio", label: "Início", icon: House, exact: true },
  { href: "/trilhas", label: "Trilhas", icon: Route },
  { href: "/cursos", label: "Cursos", icon: BookOpen },
  { href: "/certificados", label: "Certificados", icon: Award },
];

const mobileItems: NavItem[] = desktopItems.slice(0, 3);

export function StudentShell({
  user,
  children,
}: {
  user: ShellUser;
  children: React.ReactNode;
}) {
  return (
    <ShellFrame
      logo={<Logo href="/inicio" size="sm" />}
      topBarEnd={
        <>
          <LocaleToggle className="px-2" />
          <ThemeToggle />
          <UserMenu user={user} />
        </>
      }
      sidebar={
        <>
          <div className="flex h-16 items-center px-5 md:justify-center md:px-0 lg:justify-start lg:px-5">
            <Logo href="/inicio" className="md:hidden lg:inline-flex" />
            <Logo href="/inicio" markOnly className="hidden md:inline-flex lg:hidden" />
          </div>
          <div className="mt-2 flex-1">
            <SidebarNav items={desktopItems} label="Navegação principal" />
          </div>
          <div className="border-t p-3">
            <UserMenu user={user} variant="full" className="md:justify-center lg:justify-start" />
          </div>
        </>
      }
      bottomNav={
        <BottomNav
          items={mobileItems}
          label="Navegação principal"
          extra={<ProfileTab />}
        />
      }
    >
      <GuestBanner isGuest={!!user.isGuest} />
      {children}
    </ShellFrame>
  );
}

/** Mobile "Perfil" tab: a real link to the profile page (account, theme, sign out).
 *  Rendered inside the BottomNav's extra <li>. */
function ProfileTab() {
  const pathname = usePathname();
  const t = useT();
  const active = isActivePath(pathname, { href: "/perfil" });
  return (
    <Link
      href="/perfil"
      aria-current={active ? "page" : undefined}
      className={
        active
          ? "relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium text-foreground"
          : "relative flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
      }
    >
      {active && (
        <span
          aria-hidden="true"
          className="absolute top-0 h-0.5 w-8 rounded-full bg-gradient-brand"
        />
      )}
      <UserRound
        aria-hidden="true"
        className={active ? "size-5 text-sidebar-primary" : "size-5"}
        strokeWidth={active ? 2.25 : 1.75}
      />
      {t("Perfil")}
    </Link>
  );
}
