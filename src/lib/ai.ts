import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { AI_MODEL, aiEnabled } from "./config";

let client: Anthropic | null = null;

export function getClient(): Anthropic | null {
  if (!aiEnabled()) return null;
  client ??= new Anthropic();
  return client;
}

export { AI_MODEL };

/** Extracts the concatenated text blocks of a response. */
export function textOf(content: { type: string }[]): string {
  return content
    .filter((b): b is { type: "text"; text: string } => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
}

export function describeAiError(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) return "AI service authentication failed (check ANTHROPIC_API_KEY).";
  if (error instanceof Anthropic.RateLimitError) return "AI service is rate-limited — try again shortly.";
  if (error instanceof Anthropic.BadRequestError) return "AI request was rejected.";
  if (error instanceof Anthropic.APIError) return `AI service error (${error.status ?? "unknown"}).`;
  return "AI service unavailable.";
}
