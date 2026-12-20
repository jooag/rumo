import { Compass } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Logo } from "@/components/layout/logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 text-center">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-grid text-foreground opacity-50 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]"
      />
      <Logo className="mb-12" />
      <div className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-focus-soft text-focus-strong">
        <Compass className="size-7" aria-hidden="true" />
      </div>
      <p className="font-mono text-sm font-medium text-muted-foreground">404</p>
      <h1 className="mt-2">Esta trilha não existe</h1>
      <p className="mt-3 max-w-md text-pretty text-muted-foreground">
        A página que você procura foi movida ou nunca existiu. Que tal voltar ao início?
      </p>
      <Link href="/" className={cn(buttonVariants({ size: "lg" }), "mt-8 h-11 rounded-xl px-5")}>
        Voltar ao início
      </Link>
    </main>
  );
}
