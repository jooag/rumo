"use client";

import { GraduationCap, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";

type Role = "student" | "admin";

/**
 * One-click demo: creates a private guest account (POST /api/v1/demo/guest)
 * and opens the app signed in. No shared credentials; guests are deleted after 24h.
 */
export function DemoAccess() {
  const t = useT();
  const [pending, setPending] = useState<Role | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function explore(role: Role) {
    setPending(role);
    setError(null);
    try {
      const res = await fetch("/api/v1/demo/guest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = (await res.json().catch(() => null)) as { redirect?: string; error?: { message?: string } } | null;
      if (!res.ok || !data?.redirect) throw new Error(data?.error?.message ?? t("Não foi possível iniciar a demonstração. Tente novamente."));
      // Full page load: the new identity starts with fresh client state (see use-sign-out.ts).
      window.location.replace(data.redirect);
    } catch (e) {
      setPending(null);
      setError(t((e as Error).message));
    }
  }

  return (
    <section aria-labelledby="demo-access-title" className="mt-6 rounded-2xl border bg-muted/40 p-4">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-focus-strong" aria-hidden="true" />
        <div className="min-w-0 space-y-1">
          <h2 id="demo-access-title" className="text-sm font-semibold">
            {t("Explore sem criar conta")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("Uma conta de demonstração só sua, com dados de exemplo. Ela é apagada em 24 horas.")}
          </p>
        </div>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-xl"
          disabled={pending !== null}
          onClick={() => explore("student")}
        >
          {pending === "student" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <GraduationCap aria-hidden="true" />}
          {t("Explorar como aluno")}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-xl"
          disabled={pending !== null}
          onClick={() => explore("admin")}
        >
          {pending === "admin" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}
          {t("Explorar como admin")}
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
