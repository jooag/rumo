import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { CourseEditor } from "@/components/admin/course-editor";
import { getT } from "@/i18n/server";
import { requirePageRole } from "@/server/auth/guards";
import { getCourseTree } from "@/server/services/admin-courses";

export const instant = false;

type Params = PageProps<"/[lang]/admin/cursos/[id]">["params"];

async function loadCourse(id: string) {
  const parsed = z.uuid().safeParse(id);
  return parsed.success ? getCourseTree(parsed.data) : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  await requirePageRole("admin");
  const [course, t] = await Promise.all([loadCourse(id), getT()]);
  return { title: course ? t("{title} · Cursos", { title: course.title }) : t("Curso") };
}

export default async function AdminCourseEditorPage({ params }: { params: Params }) {
  const [id] = await Promise.all([params.then((p) => p.id), requirePageRole("admin")]);
  const course = await loadCourse(id);
  if (!course) notFound();
  // The full tree goes to the client editor; every write re-fetches it via the API.
  return <CourseEditor initialCourse={course} />;
}
