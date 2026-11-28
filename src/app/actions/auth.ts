"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, getCurrentUser, hashPassword, hashToken, newToken, rateLimit, verifyPassword } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";
import { parseJson } from "@/lib/json";
import { DEMO_MODE } from "@/lib/config";
import { audit } from "@/lib/audit";
import { DEMO_ACCOUNTS } from "@/lib/demo-accounts";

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
  if (!rateLimit(`register:${domain}`, 30)) return { error: "Too many attempts. Try again later.", values };

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return { error: "An account with this email already exists. Sign in instead.", values };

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
  await sendVerificationEmail(user.email, token);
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
  if (!rateLimit(`login:${email}`)) return { error: "Too many sign-in attempts. Try again in 10 minutes.", values };
  const user = await db.user.findUnique({ where: { email } });
  // Same message for unknown email and wrong password (no account enumeration).
  if (!user || !(await verifyPassword(password, user.passwordHash))) return { error: "Email or password is incorrect.", values };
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
