"use client";

import { Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Opens the browser print dialog for the current page (the certificate document). */
export function PrintButton({ className }: { className?: string }) {
  return (
    <Button
      size="lg"
      className={cn("h-9 rounded-xl bg-track-gradient px-4 text-sm text-white shadow-glow hover:opacity-95", className)}
      onClick={() => window.print()}
    >
      <Printer aria-hidden="true" />
      Imprimir
    </Button>
  );
}
