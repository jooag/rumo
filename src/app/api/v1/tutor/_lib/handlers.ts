import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { getRequestLocale } from "@/i18n/server";
import { translate } from "@/i18n/translate";
import type { AuthSession } from "@/server/auth/guards";
import { errorResponse } from "@/server/auth/guards";
import { listTutorHistory, startTutorTurn, TutorError, type TutorScopeInput } from "@/server/ai/tutor";
import type { TutorHistoryResponse, TutorStreamEvent } from "@/server/ai/tutor-types";

/**
 * HTTP side of the tutor, shared by the course route (/tutor/:courseId/messages)
 * and the global route (/tutor/global/messages). Authorization happens in
 * startTutorTurn / listTutorHistory (scope resolution), not here.
 * Language: the rumo-locale cookie / Accept-Language (getRequestLocale) picks
 * the lesson text, the answer language and the language of error messages.
 */

const bodySchema = z.object({ message: z.string({ error: "Escreva uma pergunta." }) });

function tutorErrorResponse(err: TutorError, locale: Locale): Response {
  const res = errorResponse(err.status, err.code, err.localizedMessage(locale));
  if (err.retryAfterSeconds) res.headers.set("Retry-After", String(err.retryAfterSeconds));
  return res;
}

/** GET: the current user's conversation in this scope (oldest first, last 50). */
export async function tutorHistoryResponse(session: AuthSession, scope: TutorScopeInput): Promise<Response> {
  const locale = await getRequestLocale();
  try {
    const messages = await listTutorHistory(session, scope, locale);
    return Response.json({ messages } satisfies TutorHistoryResponse, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof TutorError) return tutorErrorResponse(err, locale);
    throw err;
  }
}

/**
 * POST { message }: checks (400/403/404/429/503) answer as JSON errors;
 * otherwise the answer streams as NDJSON events (see TutorStreamEvent).
 */
export async function tutorTurnResponse(req: Request, session: AuthSession, scope: TutorScopeInput): Promise<Response> {
  const locale = await getRequestLocale();
  const json: unknown = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json ?? {});
  if (!parsed.success) {
    return tutorErrorResponse(new TutorError(400, "VALIDATION_ERROR", "Escreva uma pergunta."), locale);
  }
  const body = parsed.data;

  let events: AsyncIterable<TutorStreamEvent>;
  try {
    events = await startTutorTurn({ session, scope, message: body.message, abortSignal: req.signal, locale });
  } catch (err) {
    if (err instanceof TutorError) return tutorErrorResponse(err, locale);
    throw err;
  }

  const encoder = new TextEncoder();
  let closed = false;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: TutorStreamEvent) => {
        if (!closed) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        for await (const event of events) {
          if (closed) break; // client went away: stop reading the model stream
          send(event);
        }
      } catch (err) {
        if (!closed && !req.signal.aborted) {
          console.error("[tutor] stream failed:", (err as Error)?.message);
          send({ type: "error", code: "TUTOR_ERROR", message: translate(locale, "Não consegui responder agora.") });
        }
      } finally {
        if (!closed) {
          closed = true;
          controller.close();
        }
      }
    },
    cancel() {
      // The browser closed the connection (navigated away or pressed "Parar").
      closed = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
