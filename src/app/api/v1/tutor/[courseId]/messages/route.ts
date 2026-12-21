import { connection } from "next/server";
import { z } from "zod";
import { errorResponse, withAuth } from "@/server/auth/guards";
import { listTutorHistory, startTutorTurn, TutorError } from "@/server/ai/tutor";
import type { TutorHistoryResponse, TutorStreamEvent } from "@/server/ai/tutor-types";

type Ctx = RouteContext<"/api/v1/tutor/[courseId]/messages">;

const bodySchema = z.object({ message: z.string({ error: "Escreva uma pergunta." }) });

function tutorErrorResponse(err: TutorError): Response {
  const res = errorResponse(err.status, err.code, err.message);
  if (err.retryAfterSeconds) res.headers.set("Retry-After", String(err.retryAfterSeconds));
  return res;
}

/**
 * GET /api/v1/tutor/:courseId/messages — the current user's conversation with
 * the tutor in this course (oldest first, last 50). Enrolled students or admins.
 */
export const GET = withAuth<Ctx>(async (_req, ctx, session) => {
  await connection();
  const { courseId } = await ctx.params;
  try {
    const messages = await listTutorHistory(session, courseId);
    return Response.json({ messages } satisfies TutorHistoryResponse, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof TutorError) return tutorErrorResponse(err);
    throw err;
  }
});

/**
 * POST /api/v1/tutor/:courseId/messages { message } — asks the tutor.
 * Checks (400/403/404/429/503) answer as JSON errors; otherwise the answer
 * streams as NDJSON events (see TutorStreamEvent).
 */
export const POST = withAuth<Ctx>(async (req, ctx, session) => {
  await connection();
  const { courseId } = await ctx.params;
  const json: unknown = await req.json().catch(() => null);
  const body = bodySchema.parse(json ?? {});

  let events: AsyncIterable<TutorStreamEvent>;
  try {
    events = await startTutorTurn({ session, courseId, message: body.message, abortSignal: req.signal });
  } catch (err) {
    if (err instanceof TutorError) return tutorErrorResponse(err);
    throw err;
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of events) {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        }
      } catch (err) {
        console.error("[tutor] stream failed:", (err as Error)?.message);
        const event: TutorStreamEvent = { type: "error", code: "TUTOR_ERROR", message: "Não consegui responder agora." };
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
});
