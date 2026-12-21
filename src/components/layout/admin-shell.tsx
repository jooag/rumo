"use client";

import { BookOpen, LayoutDashboard, Users } from "lucide-react";

import { useT } from "@/i18n/client";

import { LocaleToggle } from "./locale-switcher";
import { Logo } from "./logo";
import { BottomNav, ShellFrame, SidebarNav, type NavItem } from "./nav";
import { ThemeToggle } from "./theme-toggle";
import { GuestBanner } from "./guest-banner";
import type { ShellUser } from "./types";
import { UserMenu } from "./user-menu";

const items: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/cursos", label: "Cursos", icon: BookOpen },
  { href: "/admin/alunos", label: "Alunos", icon: Users },
];

function AdminTag({ className }: { className?: string }) {
  return (
    <span
      className={`rounded-md bg-focus-soft px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-focus-strong uppercase ${className ?? ""}`}
    >
      Admin
    </span>
  );
}

export function AdminShell({
  user,
  children,
}: {
  user: ShellUser;
  children: React.ReactNode;
}) {
  const t = useT();
  return (
    <ShellFrame
      logo={
        <span className="flex items-center gap-2">
          <Logo href="/admin" size="sm" />
          <AdminTag />
        </span>
      }
      topBarEnd={
        <>
          <LocaleToggle className="px-2" />
          <ThemeToggle />
          <UserMenu user={user} />
        </>
      }
      sidebar={
        <>
          <div className="flex h-16 items-center gap-2 px-5 md:justify-center md:px-0 lg:justify-start lg:px-5">
            <Logo href="/admin" className="md:hidden lg:inline-flex" />
            <Logo href="/admin" markOnly className="hidden md:inline-flex lg:hidden" />
            <AdminTag className="md:hidden lg:inline" />
          </div>
          <p className="mt-4 mb-2 px-6 text-[11px] font-medium tracking-wide text-muted-foreground uppercase md:hidden lg:block">
            {t("Gestão")}
          </p>
          <div className="flex-1 md:mt-4 lg:mt-0">
            <SidebarNav items={items} label="Navegação do administrador" />
          </div>
          <div className="border-t p-3">
            <UserMenu user={user} variant="full" className="md:justify-center lg:justify-start" />
          </div>
        </>
      }
      bottomNav={<BottomNav items={items} label="Navegação do administrador" />}
    >
      <GuestBanner isGuest={!!user.isGuest} />
      {children}
    </ShellFrame>
  );
}
