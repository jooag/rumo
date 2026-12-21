"use client";

import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

import { useSignOut } from "./use-sign-out";

/** Destructive-styled sign out; server-side session invalidation happens in useSignOut. */
export function SignOutButton({ className }: { className?: string }) {
  const { signOut, pending } = useSignOut();
  const t = useT();
  return (
    <Button
      variant="destructive"
      size="lg"
      className={cn("h-11 w-full rounded-xl sm:w-auto sm:px-6", className)}
      onClick={signOut}
      disabled={pending}
    >
      <LogOut aria-hidden="true" />
      {pending ? t("Saindo…") : t("Sair da conta")}
    </Button>
  );
}
