"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type {
  TutorCitation,
  TutorHistoryResponse,
  TutorMessage,
  TutorStreamEvent,
} from "@/server/ai/tutor-types";

export type ChatMessage = TutorMessage & {
  /** True while the answer is still streaming (text not yet validated by the server). */
  pending?: boolean;
  /** Answer came from the server cache. */
  cached?: boolean;
};

export type ChatError = { code: string; message: string; retryAfterSeconds?: number };

type Status = "idle" | "loading-history" | "streaming";

/** pt source; the chat translates `error.message` with t() when it renders the banner. */
const GENERIC_ERROR = "Não consegui falar com o tutor agora. Verifique sua conexão e tente de novo.";

async function readError(res: Response): Promise<ChatError> {
  const retry = Number(res.headers.get("Retry-After") ?? "") || undefined;
  try {
    const body = (await res.json()) as { error?: { code?: string; message?: string } };
    return { code: body.error?.code ?? `HTTP_${res.status}`, message: body.error?.message ?? GENERIC_ERROR, retryAfterSeconds: retry };
  } catch {
    return { code: `HTTP_${res.status}`, message: GENERIC_ERROR, retryAfterSeconds: retry };
  }
}

/** Splits an NDJSON byte stream into parsed events. */
async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<TutorStreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) yield JSON.parse(line) as TutorStreamEvent;
    }
  }
  if (buffer.trim()) yield JSON.parse(buffer) as TutorStreamEvent;
}

/**
 * Tutor conversation state: loads the history once (on first open), sends a
 * question and renders the answer while it streams. The streamed text is
 * provisional; the `final` event replaces it with the server-validated answer
 * (or the refusal) plus the verified citations.
 */
/** `courseId` = course tutor; `null` = global tutor (every enrolled course). */
export function useTutorChat(courseId: string | null) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<ChatError | null>(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const endpoint = courseId ? `/api/v1/tutor/${courseId}/messages` : "/api/v1/tutor/global/messages";

  useEffect(() => () => abortRef.current?.abort(), []);

  const loadHistory = useCallback(async () => {
    if (historyLoaded) return;
    setStatus("loading-history");
    try {
      const res = await fetch(endpoint, { cache: "no-store" });
      if (!res.ok) {
        setError(await readError(res));
        return;
      }
      const data = (await res.json()) as TutorHistoryResponse;
      setMessages((current) => (current.length ? current : data.messages));
      setHistoryLoaded(true);
    } catch {
      setError({ code: "NETWORK", message: GENERIC_ERROR });
    } finally {
      setStatus((s) => (s === "loading-history" ? "idle" : s));
    }
  }, [endpoint, historyLoaded]);

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || status === "streaming") return;
      setError(null);
      const now = new Date().toISOString();
      const userId = `tmp-u-${now}`;
      const assistantId = `tmp-a-${now}`;
      setMessages((m) => [
        ...m,
        { id: userId, role: "user", content: text, refused: false, citations: [], createdAt: now },
        { id: assistantId, role: "assistant", content: "", refused: false, citations: [], createdAt: now, pending: true },
      ]);
      setStatus("streaming");

      const patchAssistant = (fn: (m: ChatMessage) => ChatMessage) =>
        setMessages((list) => list.map((m) => (m.id === assistantId ? fn(m) : m)));
      const dropTurn = () => setMessages((list) => list.filter((m) => m.id !== userId && m.id !== assistantId));

      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          dropTurn();
          setError(await readError(res));
          return text; // let the composer restore the question
        }
        let finished = false;
        for await (const event of readEvents(res.body)) {
          if (event.type === "start") patchAssistant((m) => ({ ...m, cached: event.cached }));
          else if (event.type === "delta") patchAssistant((m) => ({ ...m, content: m.content + event.text }));
          else if (event.type === "reset") patchAssistant((m) => ({ ...m, content: event.text }));
          else if (event.type === "final") {
            finished = true;
            setMessages((list) =>
              list.map((m) =>
                m.id === userId ? event.user : m.id === assistantId ? { ...event.message, cached: m.cached } : m,
              ),
            );
          } else if (event.type === "error") {
            finished = true;
            dropTurn();
            setError({ code: event.code, message: event.message });
            return text;
          }
        }
        if (!finished) {
          dropTurn();
          setError({ code: "INCOMPLETE", message: GENERIC_ERROR });
          return text;
        }
      } catch (err) {
        dropTurn();
        if ((err as Error)?.name !== "AbortError") setError({ code: "NETWORK", message: GENERIC_ERROR });
        return text;
      } finally {
        abortRef.current = null;
        setStatus("idle");
      }
      return null;
    },
    [endpoint, status],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return { messages, status, error, setError, loadHistory, historyLoaded, send, stop };
}

export type { TutorCitation };
