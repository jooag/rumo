import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Database schema. Table JS keys are what Better Auth's drizzle adapter maps to
 * (`user`, `session`, `account`, `verification`); column JS keys are camelCase
 * (Better Auth field names), DB columns are snake_case.
 *
 * NOTE: no "server-only" import here so drizzle-kit and tsx scripts can load it.
 */

const tstz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const createdAt = () => tstz("created_at").notNull().defaultNow();
const updatedAt = () =>
  tstz("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ─── Enums ──────────────────────────────────────────────────────────────────
export const userRole = pgEnum("user_role", ["admin", "student"]);
export const courseLevel = pgEnum("course_level", ["beginner", "intermediate", "advanced"]);
export const courseStatus = pgEnum("course_status", ["draft", "published"]);
export const lessonType = pgEnum("lesson_type", ["text", "video"]);
export const progressStatus = pgEnum("progress_status", ["started", "completed"]);
export const tutorMessageRole = pgEnum("tutor_message_role", ["user", "assistant"]);

export const USER_ROLES = userRole.enumValues;
export type UserRole = (typeof USER_ROLES)[number];

// ─── Better Auth tables ─────────────────────────────────────────────────────
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  /** Never settable by the client: Better Auth field has `input: false`. */
  role: userRole("role").notNull().default("student"),
  /**
   * One-click demo visitor (POST /api/v1/demo/guest). Never set through Better
   * Auth input; guests are deleted 24h after creation and left out of the
   * dashboard and the admin's student list.
   */
  isGuest: boolean("is_guest").notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index("user_guest_created_idx").on(t.isGuest, t.createdAt)]);

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: tstz("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: tstz("access_token_expires_at"),
    refreshTokenExpiresAt: tstz("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: tstz("expires_at").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

// ─── Catalog ────────────────────────────────────────────────────────────────
export const tracks = pgTable("tracks", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  tagline: text("tagline").notNull(),
  description: text("description").notNull(),
  // English versions (null = show the Portuguese text). See src/server/i18n/content.ts.
  taglineEn: text("tagline_en"),
  descriptionEn: text("description_en"),
  position: integer("position").notNull(),
  color: text("color").notNull(),
});

export const courses = pgTable(
  "courses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "restrict" }),
    positionInTrack: integer("position_in_track").notNull(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    descriptionMd: text("description_md").notNull(),
    level: courseLevel("level").notNull(),
    coverUrl: text("cover_url"),
    /** Suggested first questions for the AI tutor (answerable from the lessons). */
    starterQuestions: text("starter_questions").array().notNull().default(sql`'{}'::text[]`),
    titleEn: text("title_en"),
    summaryEn: text("summary_en"),
    descriptionMdEn: text("description_md_en"),
    starterQuestionsEn: text("starter_questions_en").array(),
    status: courseStatus("status").notNull().default("draft"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("courses_track_position_idx").on(t.trackId, t.positionInTrack),
    index("courses_status_idx").on(t.status),
  ],
);

export const modules = pgTable(
  "modules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    titleEn: text("title_en"),
    position: integer("position").notNull(),
  },
  (t) => [unique("modules_course_position_uq").on(t.courseId, t.position)],
);

export const lessons = pgTable(
  "lessons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    moduleId: uuid("module_id")
      .notNull()
      .references(() => modules.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    type: lessonType("type").notNull(),
    contentMd: text("content_md").notNull(),
    titleEn: text("title_en"),
    contentMdEn: text("content_md_en"),
    videoUrl: text("video_url"),
    durationMin: integer("duration_min").notNull(),
    aiSummary: text("ai_summary"),
    aiSummarySourceHash: text("ai_summary_source_hash"),
    aiSummaryModel: text("ai_summary_model"),
    aiSummaryAt: tstz("ai_summary_at"),
    /** English translation of ai_summary, for display only (the router reads ai_summary). */
    aiSummaryEn: text("ai_summary_en"),
  },
  (t) => [
    unique("lessons_module_position_uq").on(t.moduleId, t.position),
    index("lessons_course_id_idx").on(t.courseId),
  ],
);

// ─── Learning activity ──────────────────────────────────────────────────────
export const enrollments = pgTable(
  "enrollments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    enrolledAt: tstz("enrolled_at").notNull().defaultNow(),
    completedAt: tstz("completed_at"),
  },
  (t) => [
    unique("enrollments_user_course_uq").on(t.userId, t.courseId),
    index("enrollments_course_completed_idx").on(t.courseId, t.completedAt),
    index("enrollments_enrolled_at_idx").on(t.enrolledAt),
  ],
);

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    status: progressStatus("status").notNull(),
    startedAt: tstz("started_at").notNull().defaultNow(),
    completedAt: tstz("completed_at"),
    lastSeenAt: tstz("last_seen_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: "lesson_progress_pk", columns: [t.userId, t.lessonId] }),
    index("lesson_progress_lesson_status_idx").on(t.lessonId, t.status),
    index("lesson_progress_user_course_idx").on(t.userId, t.courseId),
  ],
);

export const certificates = pgTable("certificates", {
  id: uuid("id").primaryKey().defaultRandom(),
  enrollmentId: uuid("enrollment_id")
    .notNull()
    .unique()
    .references(() => enrollments.id, { onDelete: "cascade" }),
  code: text("code").notNull().unique(),
  issuedAt: tstz("issued_at").notNull().defaultNow(),
});

export const tutorMessages = pgTable(
  "tutor_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    courseId: uuid("course_id").references(() => courses.id, { onDelete: "cascade" }),
    role: tutorMessageRole("role").notNull(),
    content: text("content").notNull(),
    citedLessonIds: uuid("cited_lesson_ids")
      .array()
      .notNull()
      .default(sql`'{}'::uuid[]`),
    refused: boolean("refused").notNull().default(false),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    createdAt: createdAt(),
  },
  (t) => [index("tutor_messages_user_course_created_idx").on(t.userId, t.courseId, t.createdAt)],
);

// ─── Inferred types ─────────────────────────────────────────────────────────
export type User = typeof user.$inferSelect;
export type NewUser = typeof user.$inferInsert;
export type Session = typeof session.$inferSelect;
export type Account = typeof account.$inferSelect;
export type Verification = typeof verification.$inferSelect;
export type Track = typeof tracks.$inferSelect;
export type NewTrack = typeof tracks.$inferInsert;
export type Course = typeof courses.$inferSelect;
export type NewCourse = typeof courses.$inferInsert;
export type Module = typeof modules.$inferSelect;
export type NewModule = typeof modules.$inferInsert;
export type Lesson = typeof lessons.$inferSelect;
export type NewLesson = typeof lessons.$inferInsert;
export type Enrollment = typeof enrollments.$inferSelect;
export type NewEnrollment = typeof enrollments.$inferInsert;
export type LessonProgress = typeof lessonProgress.$inferSelect;
export type NewLessonProgress = typeof lessonProgress.$inferInsert;
export type Certificate = typeof certificates.$inferSelect;
export type NewCertificate = typeof certificates.$inferInsert;
export type TutorMessage = typeof tutorMessages.$inferSelect;
export type NewTutorMessage = typeof tutorMessages.$inferInsert;
export type CourseLevel = (typeof courseLevel.enumValues)[number];
export type CourseStatus = (typeof courseStatus.enumValues)[number];
export type LessonType = (typeof lessonType.enumValues)[number];
export type ProgressStatus = (typeof progressStatus.enumValues)[number];
