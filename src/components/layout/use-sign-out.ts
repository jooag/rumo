"use client";

import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";

export function useSignOut() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const signOut = useCallback(() => {
    startTransition(async () => {
      const { error } = await authClient.signOut();
      if (error) {
        toast.error("Não foi possível sair. Tente novamente.");
        return;
      }
      router.replace("/login");
      router.refresh();
    });
  }, [router]);

  return { signOut, pending };
}
