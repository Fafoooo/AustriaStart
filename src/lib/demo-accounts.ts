// DEMO DATA — fictional people. Emails use the reserved ".invalid" TLD so they
// can never belong to a real person or receive mail.
export const DEMO_ACCOUNTS = {
  student: { email: "sofia.demo@demo.austriastart.invalid", name: "Sofia (demo student)" },
  ukraine: { email: "olena.demo@demo.austriastart.invalid", name: "Olena (demo student)" },
  admin: { email: "admin@demo.austriastart.invalid", name: "Demo administrator" },
} as const;

/**
 * Demo accounts share a documented password, so they may only sign in while DEMO_MODE="true".
 * Pure helper (no server imports) so it can be unit-tested.
 */
export function demoAccountAllowed(isDemo: boolean, demoMode: boolean): boolean {
  return !isDemo || demoMode;
}

/** Whether the seed may create demo accounts and DEMO DATA. */
export function shouldSeedDemo(env: Record<string, string | undefined>): boolean {
  return env.DEMO_MODE === "true";
}

/** The demo password comes only from SEED_DEMO_PASSWORD: there is no built-in default. */
export function demoSeedPassword(env: Record<string, string | undefined>): string {
  const pw = env.SEED_DEMO_PASSWORD?.trim();
  if (!pw) throw new Error("SEED_DEMO_PASSWORD is not set. Set it in .env to seed the demo accounts (DEMO_MODE=\"true\").");
  if (pw.length < 10) throw new Error("SEED_DEMO_PASSWORD must be at least 10 characters.");
  return pw;
}
