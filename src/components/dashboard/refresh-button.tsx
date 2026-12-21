"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

/**
 * Drops the Redis cache (POST /api/v1/admin/dashboard/refresh — admin-only, re-checked server-side)
 * and re-renders the server component with fresh numbers.
 */
export function RefreshButton({ track }: { track: string | null }) {
  const t = useT();
  const router = useRouter();
  const [posting, setPosting] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const busy = posting || refreshing;

  async function onClick() {
    setPosting(true);
    try {
      const qs = track ? `?track=${encodeURIComponent(track)}` : "";
      const res = await fetch(`/api/v1/admin/dashboard/refresh${qs}`, {
        method: "POST",
      });
      if (!res.ok) throw new Error(String(res.status));
      startTransition(() => router.refresh());
      toast.success(t("Métricas recalculadas."));
    } catch {
      toast.error(t("Não foi possível atualizar as métricas."));
    } finally {
      setPosting(false);
    }
  }

  return (
    <Button variant="outline" size="lg" onClick={onClick} disabled={busy} aria-busy={busy}>
      <RefreshCw className={cn(busy && "animate-spin")} aria-hidden="true" />
      {busy ? t("Atualizando…") : t("Atualizar")}
    </Button>
  );
}
