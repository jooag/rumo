"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useT();
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
      <div className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <TriangleAlert className="size-7" aria-hidden="true" />
      </div>
      <h1>{t("Algo deu errado")}</h1>
      <p className="mt-3 max-w-md text-pretty text-muted-foreground">
        {t("Tivemos um problema ao carregar esta página. Tente novamente — se persistir, volte ao início.")}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-2">
        <Button size="lg" className="h-11 rounded-xl px-5" onClick={() => retry()}>
          <RotateCcw aria-hidden="true" />
          {t("Tentar novamente")}
        </Button>
        <Link href="/" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 rounded-xl px-5")}>
          {t("Ir para o início")}
        </Link>
      </div>
    </main>
  );
}
