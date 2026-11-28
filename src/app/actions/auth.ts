"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { burnPasswordCheck, clientIp, createSession, destroySession, getCurrentUser, hashPassword, hashToken, limiter, newToken, rateLimit, verifyPassword } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";
import { parseJson } from "@/lib/json";
import { DEMO_MODE } from "@/lib/config";
import { audit } from "@/lib/audit";
import { DEMO_ACCOUNTS, demoAccountAllowed } from "@/lib/demo-accounts";
import { failureDelayMs } from "@/lib/rate-limit";

const WINDOW_10_MIN = 10 * 60 * 1000;
const WINDOW_1_H = 60 * 60 * 1000;
/** Failed sign-ins allowed per IP + email, and per IP across all emails, per 10 minutes. */
const LOGIN_FAILS_PER_ACCOUNT = 8;
const LOGIN_FAILS_PER_IP = 30;
/**
 * IP-independent cap per email (per hour), so rotating IPs cannot give unlimited guesses.
 * Above a few failures each attempt is also slowed down progressively.
 */
const LOGIN_FAILS_PER_EMAIL = 50;
/** Registration attempts allowed per IP per hour, plus a global hourly safety cap. */
const REGISTRATIONS_PER_IP = 10;
const REGISTRATIONS_GLOBAL = 300;

export type FormState = { error?: string; ok?: string; values?: Record<string, string> } | undefined;

// React 19 resets forms after an action; echo back non-secret values so users don't lose input.
function keep(formData: FormData, keys: string[]): Record<string, string> {
  return Object.fromEntries(keys.map((k) => [k, String(formData.get(k) ?? "").slice(0, 200)]));
}

const RegisterSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(120),
  password: z.string().min(10, "Use at least 10 characters").max(200),
  university: z.string().min(1, "Select your university"),
  consent: z.literal("on", { message: "Please confirm the privacy notice" }),
});

export async function register(_: FormState, formData: FormData): Promise<FormState> {
  const values = keep(formData, ["name", "email", "university", "consent"]);
  const parsed = RegisterSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input", values };
  const { name, email, password, university } = parsed.data;

  const uni = await db.university.findUnique({ where: { slug: university } });
  if (!uni) return { error: "Select your university", values };
  const domains = parseJson<string[]>(uni.studentEmailDomains, []);
  const domain = email.split("@")[1] ?? "";
  if (domains.length > 0 && !domains.some((d) => domain === d)) {
    return { error: `Please use your official ${uni.shortName} student email (…@${domains.join(" or …@")}).`, values };
  }
  // Per client, not per university domain: a shared key would let anyone block all registrations.
  // The global cap only bounds abuse when the client IP is unknown (no trusted proxy configured).
  const regIp = await clientIp();
  if ((regIp && !rateLimit(`register-ip:${regIp}`, REGISTRATIONS_PER_IP, WINDOW_1_H)) || !rateLimit("register-global", REGISTRATIONS_GLOBAL, WINDOW_1_H)) {
    return { error: "Too many attempts. Try again later.", values };
  }

  const existing = await db.user.findUnique({ where: { email } });
  // Neutral wording: does not state that an account exists for this address.
  if (existing) return { error: "We could not create an account with these details. If you have registered before, sign in instead.", values };

  const user = await db.user.create({
    data: {
      email,
      name,
      passwordHash: await hashPassword(password),
      profile: { create: { universityId: uni.id, city: uni.city } },
      connection: { create: {} },
    },
  });
  const token = newToken();
  await db.emailToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 24 * 3600 * 1000) } });
  await sendVerificationEmail(email, token);
  await audit(user.id, "USER_REGISTERED", "User", user.id);
  await createSession(user.id);
  redirect("/verify");
}

export async function resendVerification(): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.emailVerifiedAt) redirect("/onboarding");
  if (!rateLimit(`resend:${user.id}`, 5)) return { error: "Please wait before requesting another email." };
  const token = newToken();
  await db.emailToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 24 * 3600 * 1000) } });
  if (!(await sendVerificationEmail(user.email, token))) return { error: "Email delivery is not configured on this server yet." };
  return { ok: "A new verification email has been sent." };
}

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const values = keep(formData, ["email"]);
  const parsed = LoginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input", values };
  const { email, password } = parsed.data;
  // Failures are counted per IP + email and per IP (when the IP is trustworthy), and per email
  // regardless of IP. Slots are reserved before the async password check, so concurrent attempts
  // cannot all slip past the limit; a successful sign-in gives its reservation back.
  const ip = await clientIp();
  const keys: [string, number, number][] = [[`login-email:${email}`, LOGIN_FAILS_PER_EMAIL, WINDOW_1_H]];
  if (ip) keys.push([`login:${ip}:${email}`, LOGIN_FAILS_PER_ACCOUNT, WINDOW_10_MIN], [`login-ip:${ip}`, LOGIN_FAILS_PER_IP, WINDOW_10_MIN]);
  const priorEmailFailures = limiter.count(keys[0][0]);
  const allowed = keys.map(([key, limit, windowMs]) => limiter.consume(key, limit, windowMs)).every(Boolean);
  if (!allowed) return { error: "Too many sign-in attempts. Try again later.", values };
  const delay = failureDelayMs(priorEmailFailures);
  if (delay) await new Promise((r) => setTimeout(r, delay));
  const user = await db.user.findUnique({ where: { email } });
  // Unknown emails still run a bcrypt comparison, so response time does not reveal which accounts exist.
  const passwordOk = user ? await verifyPassword(password, user.passwordHash) : await burnPasswordCheck(password);
  // Demo accounts share a documented password: they cannot sign in unless DEMO_MODE="true".
  if (!user || !passwordOk || !demoAccountAllowed(user.isDemo, DEMO_MODE)) {
    // The reserved slots stay counted as failures. Same message for unknown email and wrong password.
    return { error: "Email or password is incorrect.", values };
  }
  for (const [key] of keys) limiter.release(key);
  if (ip) limiter.reset(`login:${ip}:${email}`);
  await createSession(user.id);
  await audit(user.id, "USER_LOGIN", "User", user.id);
  if (!user.emailVerifiedAt) redirect("/verify");
  redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");
}

export async function demoLogin(formData: FormData): Promise<void> {
  if (!DEMO_MODE) redirect("/login");
  const key = String(formData.get("role") ?? "student");
  const account = key === "admin" ? DEMO_ACCOUNTS.admin : key === "ukraine" ? DEMO_ACCOUNTS.ukraine : DEMO_ACCOUNTS.student;
  const user = await db.user.findFirst({ where: { isDemo: true, email: account.email } });
  if (!user) redirect("/login?error=demo-missing");
  await createSession(user.id);
  redirect(user.role === "ADMIN" ? "/admin" : key === "ukraine" ? "/ukraine" : "/dashboard");
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect("/");
}
