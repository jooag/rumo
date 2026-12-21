import type { AdminCourseTree, AdminLesson, AdminModule } from "@/server/services/admin-courses";

/** Course tree as received by client components (Dates may arrive as ISO strings after a refetch). */
type Loose<T> = { [K in keyof T]: T[K] extends Date ? Date | string : T[K] extends Date | null ? Date | string | null : T[K] };

export type EditorLesson = Loose<AdminLesson>;
export type EditorModule = Omit<AdminModule, "lessons"> & { lessons: EditorLesson[] };
export type EditorCourse = Omit<Loose<AdminCourseTree>, "modules"> & { modules: EditorModule[] };
