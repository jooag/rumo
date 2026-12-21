"use client";

/**
 * AI tutor panel. Course tutor: mounted by the course and lesson pages.
 * Global tutor (`courseId: null`): mounted on /inicio, answers across every
 * enrolled course. Renders its own floating trigger + side sheet (≥ md) /
 * bottom drawer (mobile).
 */

import { Sparkles } from "lucide-react";
import { useCallback, useState, useSyncExternalStore } from "react";

import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

import { TutorChat } from "./tutor-chat";
import { useTutorChat } from "./use-tutor-chat";

export type TutorPanelProps = {
  /** null = global tutor (every course the student is enrolled in). */
  courseId: string | null;
  /** Course title; for the global tutor, a label such as "Seus cursos". */
  courseTitle: string;
  starterQuestions: string[];
  /** Lesson being viewed, if any (lets the UI highlight citations to it). */
  currentLessonId?: string;
};

const DESKTOP_QUERY = "(min-width: 768px)";

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(DESKTOP_QUERY);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => true,
  );
}

export function TutorPanel(props: TutorPanelProps) {
  const t = useT();
  const { courseId, courseTitle } = props;
  const [open, setOpen] = useState(false);
  const isDesktop = useIsDesktop();
  const chat = useTutorChat(courseId);
  const { loadHistory } = chat;

  const onOpenChange = useCallback(
    (next: boolean) => {
      setOpen(next);
      if (next) void loadHistory();
    },
    [loadHistory],
  );

  const global = courseId === null;
  const body = <TutorChat {...props} global={global} chat={chat} onNavigate={() => setOpen(false)} />;
  const title = global ? t("Tutor dos seus cursos") : t("Tutor do curso");
  const description = global
    ? t("Tire dúvidas sobre qualquer curso em que você está matriculado. As respostas vêm só das aulas, com a fonte citada.")
    : t("Tire dúvidas sobre “{course}”. As respostas vêm só das aulas, com a fonte citada.", { course: courseTitle });

  return (
    <>
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          "group fixed right-4 z-40 inline-flex items-center gap-2 rounded-full py-2.5 pr-4 pl-3 text-sm font-medium text-white",
          "bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:right-6 md:bottom-6",
          "bg-gradient-focus shadow-lg shadow-focus/25 ring-1 ring-white/15 transition-all duration-200",
          "hover:-translate-y-0.5 hover:shadow-xl hover:shadow-focus/30 focus-visible:ring-4 focus-visible:ring-focus/40 focus-visible:outline-none",
          "motion-reduce:transition-none motion-reduce:hover:translate-y-0",
          open && "pointer-events-none opacity-0",
        )}
      >
        <span className="relative grid size-7 place-items-center rounded-full bg-white/15">
          <Sparkles className="size-4 transition-transform group-hover:rotate-12 motion-reduce:transition-none" aria-hidden />
          {chat.messages.length === 0 && (
            <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-amber-300 ring-2 ring-[color:var(--focus-from)] motion-safe:animate-pulse" />
          )}
        </span>
        {global ? t("Pergunte sobre seus cursos") : t("Pergunte ao tutor")}
      </button>

      {isDesktop ? (
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-md lg:max-w-[28rem]">
            <SheetTitle className="sr-only">{title}</SheetTitle>
            <SheetDescription className="sr-only">{description}</SheetDescription>
            {body}
          </SheetContent>
        </Sheet>
      ) : (
        <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
          <DrawerContent className="h-[88dvh] rounded-t-3xl border-t bg-popover">
            <DrawerTitle className="sr-only">{title}</DrawerTitle>
            <DrawerDescription className="sr-only">{description}</DrawerDescription>
            {body}
          </DrawerContent>
        </Drawer>
      )}
    </>
  );
}
