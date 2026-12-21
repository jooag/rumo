/**
 * Wire types of the tutor API, shared by the route handlers and the client
 * panel. Types only (erased at build time), so client components can
 * `import type` from here without pulling server code into the bundle.
 */

export type TutorCitation = {
  lessonId: string;
  lessonTitle: string;
  courseSlug: string;
  /** Shown next to the lesson in the global tutor, where citations can come from several courses. */
  courseTitle: string;
  /** Verbatim excerpt that passed the grounding check (absent for history loaded from the DB). */
  quote?: string;
};

export type TutorMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  refused: boolean;
  citations: TutorCitation[];
  createdAt: string;
};

/**
 * POST /api/v1/tutor/:courseId/messages (one course) and
 * POST /api/v1/tutor/global/messages (every enrolled course) stream NDJSON,
 * one event per line:
 *
 *   {"type":"start","cached":false}
 *   {"type":"delta","text":"…"}      ← answer text as the model writes it (unvalidated)
 *   {"type":"reset","text":"…"}      ← rare: replace the streamed text
 *   {"type":"final","user":{…},"message":{…}}  ← validated answer (or refusal) + citations, persisted
 *   {"type":"error","code":"…","message":"…"}  ← failure after the stream started
 *
 * Errors before the stream starts are plain JSON `{ error: { code, message } }`
 * with status 400/401/403/404/429/503 (429 carries Retry-After).
 */
export type TutorStreamEvent =
  | { type: "start"; cached: boolean }
  | { type: "delta"; text: string }
  | { type: "reset"; text: string }
  | { type: "final"; user: TutorMessage; message: TutorMessage }
  | { type: "error"; code: string; message: string };

export type TutorHistoryResponse = { messages: TutorMessage[] };

export const TUTOR_MAX_MESSAGE_CHARS = 1000;
