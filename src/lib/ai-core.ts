// Provider-neutral AI helpers (no server-only imports, unit-testable with mocked clients).
// The server entry point is ./ai.ts.
import type { ZodType } from "zod";
import { z } from "zod";

export type AiProvider = "gemini" | "anthropic";
type Env = Record<string, string | undefined>;

export const DEFAULT_MODELS: Record<AiProvider, string> = {
  // Current stable Flash model on the Gemini API free tier (ai.google.dev model list, Nov 2026).
  gemini: "gemini-3.8-flash",
  anthropic: "claude-opus-5-5",
};

/** Lighter free-tier model tried when the primary Gemini model is overloaded or times out. */
export const GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";

/** Errors worth retrying on another model: overload (503), rate limit (429), timeouts. */
export function isTransientAiError(error: unknown): boolean {
  const e = error as { status?: number; name?: string; message?: string } | null;
  if (!e) return false;
  if (e.status === 503 || e.status === 429 || e.status === 500 || e.status === 504) return true;
  return e.name === "AbortError" || e.name === "TimeoutError" || /timed? ?out|aborted/i.test(e.message ?? "");
}

/** Runs `fn` with each model in turn, moving on only after transient errors. */
export async function withModelFallback<T>(models: string[], fn: (model: string) => Promise<T>): Promise<T> {
  const list = [...new Set(models.filter(Boolean))];
  let lastError: unknown;
  for (const [i, model] of list.entries()) {
    try {
      return await fn(model);
    } catch (error) {
      lastError = error;
      if (!isTransientAiError(error) || i === list.length - 1) throw error;
    }
  }
  throw lastError;
}

export const PROVIDER_LABELS: Record<AiProvider, string> = { gemini: "Google Gemini", anthropic: "Anthropic Claude" };
export const PROVIDER_COMPANIES: Record<AiProvider, string> = { gemini: "Google", anthropic: "Anthropic" };

function hasKey(provider: AiProvider, env: Env): boolean {
  return provider === "gemini" ? Boolean(env.GEMINI_API_KEY) : Boolean(env.ANTHROPIC_API_KEY || env.ANTHROPIC_AUTH_TOKEN);
}

/**
 * AI_PROVIDER="gemini" | "anthropic" picks a provider explicitly (only if its key is set).
 * Otherwise: Gemini if GEMINI_API_KEY is set, else Anthropic if ANTHROPIC_API_KEY is set,
 * else null (retrieval-only assistant, heuristic change analysis, no transcript extraction).
 */
export function selectProvider(env: Env): AiProvider | null {
  const wanted = env.AI_PROVIDER?.trim().toLowerCase();
  if (wanted === "gemini" || wanted === "anthropic") return hasKey(wanted, env) ? wanted : null;
  if (hasKey("gemini", env)) return "gemini";
  if (hasKey("anthropic", env)) return "anthropic";
  return null;
}

export function modelFor(provider: AiProvider, env: Env): string {
  const override = provider === "gemini" ? env.GEMINI_MODEL : env.ANTHROPIC_MODEL;
  return override?.trim() || DEFAULT_MODELS[provider];
}

/** Parses model JSON output (tolerates ```json fences) and validates it. Null if invalid. */
export function parseJsonOutput<T>(text: string | undefined | null, schema: ZodType<T>): T | null {
  if (!text) return null;
  const unfenced = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  let value: unknown;
  try {
    value = JSON.parse(unfenced);
  } catch {
    return null;
  }
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export type ChatTurn = { role: "user" | "assistant"; content: string };
export type TextResult = { text: string; refused: boolean };

// Minimal structural type of the @google/genai client used here (lets tests pass a mock).
type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };
type GeminiContent = { role: "user" | "model"; parts: GeminiPart[] };
export type GeminiResponseLike = {
  text?: string;
  promptFeedback?: { blockReason?: string };
  candidates?: { finishReason?: string }[];
};
export type GeminiClientLike = {
  models: {
    generateContent(params: {
      model: string;
      contents: GeminiContent[];
      config: { systemInstruction: string; maxOutputTokens: number; responseMimeType?: string; responseJsonSchema?: unknown };
    }): Promise<GeminiResponseLike>;
  };
};

const REFUSAL_REASONS = new Set(["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION", "IMAGE_SAFETY"]);

function geminiRefused(res: GeminiResponseLike): boolean {
  if (res.promptFeedback?.blockReason) return true;
  const reason = res.candidates?.[0]?.finishReason;
  return Boolean(reason && REFUSAL_REASONS.has(reason));
}

/** Plain-text generation with Gemini. No tools are configured. */
export async function geminiText(
  client: GeminiClientLike,
  model: string | string[],
  opts: { system: string; turns: ChatTurn[]; maxTokens: number },
): Promise<TextResult> {
  const res = await withModelFallback(Array.isArray(model) ? model : [model], (m) => client.models.generateContent({
    model: m,
    contents: opts.turns.map((t) => ({ role: t.role === "assistant" ? "model" : "user", parts: [{ text: t.content }] })),
    config: { systemInstruction: opts.system, maxOutputTokens: opts.maxTokens },
  }));
  if (geminiRefused(res)) return { text: "", refused: true };
  return { text: (res.text ?? "").trim(), refused: false };
}

/** Structured JSON generation with Gemini (JSON Schema from the zod schema), optional inline PDF. */
export async function geminiJson<T>(
  client: GeminiClientLike,
  model: string | string[],
  opts: { system: string; text: string; schema: ZodType<T>; maxTokens: number; pdfBase64?: string; file?: { mimeType: string; base64: string } },
): Promise<T | null> {
  const parts: GeminiPart[] = [];
  if (opts.pdfBase64) parts.push({ inlineData: { mimeType: "application/pdf", data: opts.pdfBase64 } });
  if (opts.file) parts.push({ inlineData: { mimeType: opts.file.mimeType, data: opts.file.base64 } });
  parts.push({ text: opts.text });
  const res = await withModelFallback(Array.isArray(model) ? model : [model], (m) => client.models.generateContent({
    model: m,
    contents: [{ role: "user", parts }],
    config: {
      systemInstruction: opts.system,
      maxOutputTokens: opts.maxTokens,
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(opts.schema, { target: "draft-2020-12", io: "output" }),
    },
  }));
  if (geminiRefused(res)) return null;
  return parseJsonOutput(res.text, opts.schema);
}
