/** Opt-in: demo logins, the development mailbox and demo tools exist only when DEMO_MODE="true". */
export const DEMO_MODE = process.env.DEMO_MODE === "true";

export const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

export const AI_MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

export function aiEnabled(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

/** Content not re-verified within this many days shows a freshness warning. */
export const FRESHNESS_DAYS = 180;
