import "server-only";
import { createGoogleGenerativeAI, type GoogleLanguageModelOptions } from "@ai-sdk/google";
import type { LanguageModel } from "ai";
import { env } from "@/server/env";

/**
 * Gemini via the Vercel AI SDK. Switching providers means changing this file:
 * everything else depends only on `LanguageModel`.
 *
 * The API key stays on the server (this module is server-only) and is read
 * from GOOGLE_GENERATIVE_AI_API_KEY.
 */

export class AiNotConfiguredError extends Error {
  constructor() {
    super("GOOGLE_GENERATIVE_AI_API_KEY is not set");
    this.name = "AiNotConfiguredError";
  }
}

let provider: ReturnType<typeof createGoogleGenerativeAI> | null = null;

function google() {
  if (!env.GOOGLE_GENERATIVE_AI_API_KEY) throw new AiNotConfiguredError();
  provider ??= createGoogleGenerativeAI({ apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY });
  return provider;
}

export function isAiConfigured(): boolean {
  return Boolean(env.GOOGLE_GENERATIVE_AI_API_KEY);
}

/** Answer calls (TUTOR_MODEL, e.g. gemini-flash-latest). */
export function tutorModel(): LanguageModel {
  return google()(env.TUTOR_MODEL);
}

/** Router + summaries (TUTOR_ROUTER_MODEL, e.g. gemini-flash-lite-latest; separate free quota). */
export function routerModel(): LanguageModel {
  return google()(env.TUTOR_ROUTER_MODEL);
}

export const modelNames = {
  get tutor() {
    return env.TUTOR_MODEL;
  },
  get router() {
    return env.TUTOR_ROUTER_MODEL;
  },
};

/**
 * Low thinking: the tasks are extraction-like (find + quote), and thinking
 * tokens add latency before the first streamed character.
 */
export const lowThinking = {
  google: { thinkingConfig: { thinkingLevel: "low" } } satisfies GoogleLanguageModelOptions,
};

/** Retries on the SDK side: one, so a 429 does not burn three requests of the free quota. */
export const MODEL_MAX_RETRIES = 1;
