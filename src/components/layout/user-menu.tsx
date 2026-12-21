"use client";

import { Check, LogOut, Monitor, Moon, Sun, UserRound } from "lucide-react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

import { initials, type ShellUser } from "./types";
import { useSignOut } from "./use-sign-out";

const themes = [
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Escuro", icon: Moon },
  { value: "system", label: "Sistema", icon: Monitor },
] as const;

type UserMenuProps = {
  user: ShellUser;
  /** "compact" = avatar only (top bar); "full" = avatar + name/email (sidebar footer). */
  variant?: "compact" | "full";
  className?: string;
};

export function UserMenu({ user, variant = "compact", className }: UserMenuProps) {
  const { theme, setTheme } = useTheme();
  const { signOut, pending } = useSignOut();
  const router = useRouter();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Menu da conta de ${user.name}`}
        className={cn(
          "flex items-center gap-3 rounded-xl text-left outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
          variant === "full"
            ? "w-full p-2 hover:bg-sidebar-accent data-popup-open:bg-sidebar-accent"
            : "rounded-full",
          className,
        )}
      >
        <Avatar className={variant === "full" ? "size-9" : "size-8"}>
          <AvatarFallback className="bg-gradient-brand text-xs font-semibold text-white">
            {initials(user.name)}
          </AvatarFallback>
        </Avatar>
        {variant === "full" && (
          <span className="min-w-0 flex-1 md:hidden lg:block">
            <span className="block truncate text-sm font-medium">{user.name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {user.email}
            </span>
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={variant === "full" ? "start" : "end"}
        side={variant === "full" ? "top" : "bottom"}
        className="w-60"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="py-2">
            <span className="block truncate text-sm font-medium text-foreground">
              {user.name}
            </span>
            <span className="block truncate font-normal">{user.email}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        {user.role === "student" && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push("/perfil")}>
              <UserRound aria-hidden="true" />
              Perfil
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Tema</DropdownMenuLabel>
          {themes.map(({ value, label, icon: Icon }) => (
            <DropdownMenuItem key={value} onClick={() => setTheme(value)}>
              <Icon aria-hidden="true" />
              {label}
              {theme === value && (
                <Check className="ml-auto" aria-label="selecionado" />
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" disabled={pending} onClick={signOut}>
          <LogOut aria-hidden="true" />
          {pending ? "Saindo…" : "Sair"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
