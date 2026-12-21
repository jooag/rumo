/**
 * Shape of the fictional seed content. Each track file default-exports a SeedTrack.
 * Content is pt-BR. The tutor answers ONLY from `contentMd`, so lessons must be
 * self-contained and factually correct.
 */
export type SeedLesson = {
  title: string;
  type: "text" | "video";
  /** Markdown body. For video lessons: the full transcript/notes of the video. */
  contentMd: string;
  /** Leave null for now; real embed URLs are chosen later. */
  videoUrl: string | null;
  durationMin: number;
};

export type SeedModule = {
  title: string;
  lessons: SeedLesson[];
};

export type SeedCourse = {
  slug: string;
  title: string;
  summary: string; // one sentence, for cards
  descriptionMd: string; // 1–3 paragraphs for the course page
  level: "beginner" | "intermediate" | "advanced";
  modules: SeedModule[];
  /** 3 questions a student might ask the tutor, answerable from the lessons. */
  starterQuestions: string[];
};

export type SeedTrack = {
  slug: "flow" | "focus" | "mastery";
  name: string;
  tagline: string;
  description: string;
  position: number;
  courses: SeedCourse[]; // ordered
};

// ─── English overlay ────────────────────────────────────────────────────────
/**
 * English version of a seed course, in src/server/db/seed-data/en/<slug>.ts.
 * Same shape and order as the Portuguese course: modules[i].lessons[j] is the
 * translation of the pt lesson at the same position (the seed checks this).
 * Slugs, levels, types, durations and video URLs come from the pt course.
 */
export type SeedLessonEn = { title: string; contentMd: string };
export type SeedModuleEn = { title: string; lessons: SeedLessonEn[] };
export type SeedCourseEn = {
  slug: string;
  title: string;
  summary: string;
  descriptionMd: string;
  starterQuestions: string[];
  modules: SeedModuleEn[];
};
export type SeedTrackEn = {
  slug: SeedTrack["slug"];
  tagline: string;
  description: string;
};
