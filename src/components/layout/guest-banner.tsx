"use client";

import { Sparkles } from "lucide-react";

import { useT } from "@/i18n/client";

/** Thin notice shown to demo guests inside the app shells. */
export function GuestBanner({ isGuest }: { isGuest: boolean }) {
  const t = useT();
  if (!isGuest) return null;
  return (
    <div className="mb-6 flex items-center justify-center gap-2 rounded-xl bg-focus-soft px-4 py-2 text-center text-xs font-medium text-focus-strong">
      <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
      {t("Conta de demonstração: seus dados são apagados em 24 horas.")}
    </div>
  );
}
