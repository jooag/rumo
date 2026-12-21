"use client";

import { useCallback, useTransition } from "react";
import { toast } from "sonner";

import { useT } from "@/i18n/client";
import { authClient } from "@/lib/auth-client";

/**
 * Sign out, then a FULL page load to /login (not router.replace). With Cache
 * Components, Next keeps visited routes mounted but hidden (<Activity>), with
 * their state: a client-side navigation would let the next person who signs in
 * on this browser see the previous user's screens (e.g. tutor conversations).
 */
export function useSignOut() {
  const [pending, startTransition] = useTransition();
  const t = useT();

  const signOut = useCallback(() => {
    startTransition(async () => {
      const { error } = await authClient.signOut();
      if (error) {
        toast.error(t("Não foi possível sair. Tente novamente."));
        return;
      }
      window.location.replace("/login");
    });
  }, [t]);

  return { signOut, pending };
}
