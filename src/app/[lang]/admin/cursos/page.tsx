import { BookOpen, CheckCircle2, FilePen, Users } from "lucide-react";
import type { Metadata } from "next";

import { CourseList } from "@/components/admin/course-list";
import { NewCourseDialog } from "@/components/admin/new-course-dialog";
import { Stagger, StaggerItem } from "@/components/layout/motion";
import { PageHeader } from "@/components/layout/page-header";
import { formatInt } from "@/i18n/format";
import { getLocale, getT } from "@/i18n/server";
import { requirePageRole } from "@/server/auth/guards";
import { listCourses } from "@/server/services/admin-courses";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Cursos") };
}
// Behind the auth-gated (blocking) admin layout.
export const instant = false;

export default async function AdminCoursesPage() {
  await requirePageRole("admin");
  const [courses, t, locale] = await Promise.all([listCourses(), getT(), getLocale()]);

  const published = courses.filter((c) => c.status === "published").length;
  const stats = [
    { label: t("Cursos"), value: courses.length, icon: BookOpen },
    { label: t("Publicados"), value: published, icon: CheckCircle2 },
    { label: t("Rascunhos"), value: courses.length - published, icon: FilePen },
    { label: t("Matrículas"), value: courses.reduce((n, c) => n + c.enrollments, 0), icon: Users },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={t("Gestão")}
        title={t("Cursos")}
        description={t("Crie, organize e publique os cursos das trilhas Flow, Focus e Mastery.")}
        actions={<NewCourseDialog />}
        className="pb-0 md:pb-2"
      />
      <Stagger className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        {stats.map(({ label, value, icon: Icon }) => (
          <StaggerItem key={label} className="rounded-2xl border bg-card p-4 shadow-soft">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">{label}</p>
              <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {formatInt(locale, value)}
            </p>
          </StaggerItem>
        ))}
      </Stagger>
      <CourseList courses={courses} />
    </div>
  );
}
