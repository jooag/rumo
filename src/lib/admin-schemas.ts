/**
 * Zod schemas for the admin course/curriculum API. Shared by the route handlers
 * (server-side validation, the source of truth) and the admin forms (client-side hints).
 */
import { z } from "zod";

export const TRACK_SLUGS = ["flow", "focus", "mastery"] as const;
export const COURSE_LEVELS = ["beginner", "intermediate", "advanced"] as const;
export const COURSE_STATUSES = ["draft", "published"] as const;
export const LESSON_TYPES = ["text", "video"] as const;
export const MAX_STARTER_QUESTIONS = 5;

export const LEVEL_LABELS: Record<(typeof COURSE_LEVELS)[number], string> = {
  beginner: "Iniciante",
  intermediate: "Intermediário",
  advanced: "Avançado",
};

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * Accepts YouTube / youtube-nocookie URLs (embed, watch, youtu.be, shorts) and returns the
 * canonical privacy-enhanced embed URL, or null when the URL is not an allowed YouTube video.
 */
export function toYoutubeEmbedUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
  let id: string | null = null;
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    if ((parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live") && parts[1]) id = parts[1];
    else if (parts[0] === "watch" && host === "youtube.com") id = url.searchParams.get("v");
  } else if (host === "youtu.be") {
    id = url.pathname.split("/").filter(Boolean)[0] ?? null;
  }
  if (!id || !YT_ID.test(id)) return null;
  return `https://www.youtube-nocookie.com/embed/${id}`;
}

const title = (max = 160) =>
  z
    .string({ error: "Informe o título." })
    .trim()
    .min(3, "O título precisa ter pelo menos 3 caracteres.")
    .max(max, `O título pode ter no máximo ${max} caracteres.`);

const starterQuestions = z
  .array(z.string().trim().min(5, "Cada pergunta precisa ter pelo menos 5 caracteres.").max(200, "Pergunta muito longa (máx. 200)."))
  .max(MAX_STARTER_QUESTIONS, `No máximo ${MAX_STARTER_QUESTIONS} perguntas sugeridas.`);

export const courseCreateSchema = z.strictObject({
  title: title(),
  track: z.enum(TRACK_SLUGS, { error: "Escolha uma trilha válida." }),
  level: z.enum(COURSE_LEVELS, { error: "Escolha um nível válido." }),
  summary: z.string().trim().max(300, "O resumo pode ter no máximo 300 caracteres.").default(""),
  descriptionMd: z.string().max(20_000, "Descrição muito longa.").default(""),
  starterQuestions: starterQuestions.default([]),
});

export const courseUpdateSchema = z
  .strictObject({
    title: title(),
    track: z.enum(TRACK_SLUGS, { error: "Escolha uma trilha válida." }),
    level: z.enum(COURSE_LEVELS, { error: "Escolha um nível válido." }),
    summary: z.string().trim().max(300, "O resumo pode ter no máximo 300 caracteres."),
    descriptionMd: z.string().max(20_000, "Descrição muito longa."),
    starterQuestions,
    status: z.enum(COURSE_STATUSES, { error: "Status inválido." }),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nada para atualizar.");

export const moduleCreateSchema = z.strictObject({
  courseId: z.uuid("Curso inválido."),
  title: title(),
});

export const moduleUpdateSchema = z
  .strictObject({
    title: title(),
    /** 1-based target position inside the course. */
    position: z.int("Posição inválida.").min(1, "Posição inválida.").max(1000),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nada para atualizar.");

const lessonFields = {
  title: title(),
  type: z.enum(LESSON_TYPES, { error: "Tipo de aula inválido." }),
  contentMd: z.string().max(100_000, "Conteúdo muito longo."),
  videoUrl: z
    .string()
    .trim()
    .nullable()
    .transform((v, ctx) => {
      if (!v) return null;
      const embed = toYoutubeEmbedUrl(v);
      if (!embed) {
        ctx.addIssue({ code: "custom", message: "Use um link do YouTube (youtube.com ou youtube-nocookie.com)." });
        return z.NEVER;
      }
      return embed;
    }),
  durationMin: z.int("Duração inválida.").min(1, "A duração mínima é 1 minuto.").max(600, "A duração máxima é 600 minutos."),
};

const videoNeedsUrl = (v: { type?: string; videoUrl?: string | null }) =>
  v.type !== "video" || v.videoUrl !== null;

export const lessonCreateSchema = z
  .strictObject({
    moduleId: z.uuid("Módulo inválido."),
    title: lessonFields.title,
    type: lessonFields.type,
    contentMd: lessonFields.contentMd.default(""),
    videoUrl: lessonFields.videoUrl.default(null),
    durationMin: lessonFields.durationMin.default(10),
  })
  .refine(videoNeedsUrl, { message: "Aulas em vídeo precisam de um link do YouTube.", path: ["videoUrl"] });

export const lessonUpdateSchema = z
  .strictObject({
    ...lessonFields,
    /** Move to another module of the same course. */
    moduleId: z.uuid("Módulo inválido."),
    /** 1-based target position inside its module. */
    position: z.int("Posição inválida.").min(1, "Posição inválida.").max(1000),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nada para atualizar.");

export const reorderSchema = z.strictObject({
  modules: z
    .array(
      z.strictObject({
        id: z.uuid(),
        lessonIds: z.array(z.uuid()).max(500),
      }),
    )
    .max(200),
});

export const studentsQuerySchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  page: z.coerce.number().int().min(1).max(10_000).optional().default(1),
  pageSize: z.coerce.number().int().min(5).max(100).optional().default(20),
});

export type CourseCreateInput = z.input<typeof courseCreateSchema>;
export type CourseUpdateInput = z.output<typeof courseUpdateSchema>;
export type LessonCreateInput = z.output<typeof lessonCreateSchema>;
export type LessonUpdateInput = z.output<typeof lessonUpdateSchema>;
export type ReorderInput = z.output<typeof reorderSchema>;
