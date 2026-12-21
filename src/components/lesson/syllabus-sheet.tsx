"use client";

import { ListTree } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** Mobile/tablet: course syllabus in a left sheet. Closes on navigation. */
export function SyllabusSheet({
  title,
  progressLabel,
  scope,
  children,
}: {
  title: string;
  progressLabel: string;
  scope: string;
  children: React.ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // eslint-disable-next-line react-hooks/set-state-in-effect -- close the sheet after a route change
  useEffect(() => setOpen(false), [pathname]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className={cn(
          "inline-flex h-9 shrink-0 items-center gap-2 rounded-xl whitespace-nowrap border bg-card px-3 text-sm font-medium shadow-soft transition-colors hover:bg-muted lg:hidden",
        )}
      >
        <ListTree className="size-4" aria-hidden="true" />
        <span className="sm:hidden">{t("Aulas")}</span>
        <span className="hidden sm:inline">{t("Conteúdo do curso")}</span>
      </SheetTrigger>
      <SheetContent side="left" className={cn(scope, "w-[88vw] max-w-sm gap-0 p-0")}>
        <SheetHeader className="border-b p-5 pr-12">
          <SheetTitle className="text-base leading-snug font-semibold">{title}</SheetTitle>
          <SheetDescription>{progressLabel}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto p-3">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
