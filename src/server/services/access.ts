import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/server/db";
import { enrollments } from "@/server/db/schema";
import type { AuthSession } from "@/server/auth/guards";

/** True if the user is enrolled in the course. */
export async function isEnrolled(userId: string, courseId: string): Promise<boolean> {
  const row = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)))
    .limit(1);
  return row.length > 0;
}

/**
 * Lesson content and the tutor are available to admins and to students
 * enrolled in the course. Use this in every handler that serves course content.
 */
export async function canAccessCourse(session: AuthSession, courseId: string): Promise<boolean> {
  if (session.user.role === "admin") return true;
  return isEnrolled(session.user.id, courseId);
}
