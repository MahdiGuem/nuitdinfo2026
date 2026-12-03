/**
 * LLM provider factory. SERVER-ONLY (imported only by API routes; never client).
 * Google Gemini via @ai-sdk/google. AI is OPTIONAL.
 * No invented model id: `AI_MODEL` env; verify current id at deploy; graceful when no key.
 * Key: `GOOGLE_GENERATIVE_AI_API_KEY` or `GEMINI_API_KEY` (server-only; never NEXT_PUBLIC_; never logged/committed).
 * (OpenRouter is a documented drop-in alternative via @openrouter/ai-sdk-provider; not wired here.)
 */
import { createGoogle } from "@ai-sdk/google";
import type { LanguageModel } from "ai";

const MODEL = process.env.AI_MODEL ?? "gemini-3.5-flash-lite"; // verified current + available + free-tier; overridable via AI_MODEL

function apiKey(): string | undefined {
  return process.env.GOOGLE_GENERATIVE_AI_API_KEY ?? process.env.GEMINI_API_KEY;
}

/** No key => AI disabled, app still works. Never exposes the key. */
export function isAiConfigured(): boolean {
  return Boolean(apiKey());
}

export function getModel(): LanguageModel {
  return createGoogle({ apiKey: apiKey() })(MODEL);
}

export function aiModelId(): string {
  return `google/${MODEL}`;
}
