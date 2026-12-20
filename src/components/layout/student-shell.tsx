"use client";

import {
  Award,
  BookOpen,
  ChevronRight,
  House,
  LogOut,
  Monitor,
  Moon,
  Route,
  Sun,
  UserRound,
} from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

import { Logo } from "./logo";
import { BottomNav, ShellFrame, SidebarNav, type NavItem } from "./nav";
import { ThemeToggle } from "./theme-toggle";
import { initials, type ShellUser } from "./types";
import { useSignOut } from "./use-sign-out";
import { UserMenu } from "./user-menu";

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
          extra={<ProfileSheet user={user} />}
        />
      }
    >
      {children}
    </ShellFrame>
  );
}

const themeOptions = [
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Escuro", icon: Moon },
  { value: "system", label: "Sistema", icon: Monitor },
] as const;

/** Mobile "Perfil" tab: a bottom sheet with account info, shortcuts, theme and sign out. */
function ProfileSheet({ user }: { user: ShellUser }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const { signOut, pending } = useSignOut();
  const active = pathname.startsWith("/certificados");

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className={cn(
          "flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors outline-none focus-visible:bg-muted",
          active || open ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        )}
      >
        <UserRound aria-hidden="true" className="size-5" strokeWidth={1.75} />
        Perfil
      </SheetTrigger>
      <SheetContent side="bottom" className="rounded-t-3xl pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div aria-hidden="true" className="mx-auto mt-2 h-1 w-10 rounded-full bg-muted" />
        <SheetHeader className="flex-row items-center gap-3 px-5 pt-2">
          <Avatar className="size-12">
            <AvatarFallback className="bg-gradient-brand text-sm font-semibold text-white">
              {initials(user.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <SheetTitle className="truncate text-base font-semibold">{user.name}</SheetTitle>
            <SheetDescription className="truncate">{user.email}</SheetDescription>
          </div>
        </SheetHeader>
        <div className="space-y-5 px-5">
          <Link
            href="/certificados"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-soft transition-colors hover:bg-muted"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-mastery-soft text-mastery-strong">
              <Award className="size-[18px]" aria-hidden="true" />
            </span>
            <span className="flex-1 text-sm font-medium">Meus certificados</span>
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
          </Link>
          <fieldset>
            <legend className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Tema
            </legend>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
              {themeOptions.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={theme === value}
                  onClick={() => setTheme(value)}
                  className={cn(
                    "flex h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors",
                    theme === value
                      ? "bg-background text-foreground shadow-soft"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <Button
            variant="destructive"
            size="lg"
            className="h-11 w-full rounded-xl"
            onClick={signOut}
            disabled={pending}
          >
            <LogOut aria-hidden="true" />
            {pending ? "Saindo…" : "Sair da conta"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
