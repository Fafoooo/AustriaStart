import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { GoogleGenAI, ApiError as GeminiApiError } from "@google/genai";
import type { ZodType } from "zod";
import {
  GEMINI_FALLBACK_MODEL,
  geminiJson,
  geminiText,
  modelFor,
  selectProvider,
  type AiProvider,
  type ChatTurn,
  type GeminiClientLike,
  type TextResult,
} from "./ai-core";

/**
 * Provider-neutral AI entry point for the assistant, change analysis and transcript extraction.
 * Provider selection: see selectProvider() in ai-core.ts (AI_PROVIDER, GEMINI_API_KEY, ANTHROPIC_API_KEY).
 * Safeguards stay with the callers: system prompts mark knowledge/profile/diff/transcript as data,
 * no tools are ever configured, outputs are validated and filtered, per-user quotas apply.
 */

let anthropic: Anthropic | null = null;
let gemini: GoogleGenAI | null = null;

export function activeProvider(): AiProvider | null {
  return selectProvider(process.env);
}

function anthropicClient(): Anthropic {
  anthropic ??= new Anthropic();
  return anthropic;
}

function geminiClient(): GeminiClientLike {
  // Short timeout and few retries: the SDK default (5 attempts, up to 60 s apart) can keep a
  // page waiting for minutes when the model is overloaded. We fall back to a lighter model instead.
  gemini ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { timeout: 30_000, retryOptions: { attempts: 2 } } });
  return gemini as unknown as GeminiClientLike;
}

function geminiModels(): string[] {
  return [modelFor("gemini", process.env), GEMINI_FALLBACK_MODEL];
}

function textOf(content: { type: string }[]): string {
  return content
    .filter((b): b is { type: "text"; text: string } => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}

/** Chat-style text generation. Throws on provider errors (callers fall back). */
export async function generateText(opts: { system: string; turns: ChatTurn[]; maxTokens: number }): Promise<TextResult> {
  const provider = activeProvider();
  if (!provider) throw new Error("AI is not configured");
  if (provider === "gemini") return geminiText(geminiClient(), geminiModels(), opts);
  const response = await anthropicClient().beta.messages.create({
    model: modelFor("anthropic", process.env),
    max_tokens: opts.maxTokens,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium" },
    system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
    messages: opts.turns.map((t) => ({ role: t.role, content: t.content })),
  });
  if (response.stop_reason === "refusal") return { text: "", refused: true };
  return { text: textOf(response.content), refused: false };
}

/** Structured JSON generation validated against `schema`, optionally with a PDF. Null if unusable. */
export async function generateJson<T>(opts: {
  system: string;
  text: string;
  schema: ZodType<T>;
  maxTokens: number;
  pdfBase64?: string;
  /** A PDF or image (JPEG/PNG) to read, validated by the caller. */
  file?: { mimeType: "application/pdf" | "image/jpeg" | "image/png"; base64: string };
}): Promise<T | null> {
  const provider = activeProvider();
  if (!provider) throw new Error("AI is not configured");
  if (provider === "gemini") return geminiJson(geminiClient(), geminiModels(), opts);
  const response = await anthropicClient().messages.parse({
    model: modelFor("anthropic", process.env),
    max_tokens: opts.maxTokens,
    output_config: { effort: "medium", format: zodOutputFormat(opts.schema as never) },
    system: opts.system,
    messages: [
      {
        role: "user",
        content: [
          ...(opts.pdfBase64 ? [{ type: "document" as const, source: { type: "base64" as const, media_type: "application/pdf" as const, data: opts.pdfBase64 } }] : []),
          ...(opts.file?.mimeType === "application/pdf" ? [{ type: "document" as const, source: { type: "base64" as const, media_type: "application/pdf" as const, data: opts.file.base64 } }] : []),
          ...(opts.file && opts.file.mimeType !== "application/pdf" ? [{ type: "image" as const, source: { type: "base64" as const, media_type: opts.file.mimeType, data: opts.file.base64 } }] : []),
          { type: "text" as const, text: opts.text },
        ],
      },
    ],
  });
  const parsed = opts.schema.safeParse(response.parsed_output);
  return parsed.success ? parsed.data : null;
}

export function describeAiError(error: unknown): string {
  const keyHint = activeProvider() === "gemini" ? "GEMINI_API_KEY" : "ANTHROPIC_API_KEY";
  if (error instanceof GeminiApiError) {
    if (error.status === 401 || error.status === 403) return `AI service authentication failed (check ${keyHint}).`;
    if (error.status === 429) return "AI service is rate-limited — try again shortly.";
    if (error.status === 400) return "AI request was rejected.";
    return `AI service error (${error.status ?? "unknown"}).`;
  }
  if (error instanceof Anthropic.AuthenticationError) return `AI service authentication failed (check ${keyHint}).`;
  if (error instanceof Anthropic.RateLimitError) return "AI service is rate-limited — try again shortly.";
  if (error instanceof Anthropic.BadRequestError) return "AI request was rejected.";
  if (error instanceof Anthropic.APIError) return `AI service error (${error.status ?? "unknown"}).`;
  return "AI service unavailable.";
}
