import "server-only";
import { db } from "./db";
import { APP_URL } from "./config";

/**
 * Email delivery. The demo has no email provider: messages are stored in the
 * development outbox (DevEmail) and shown at /dev-mailbox when DEMO_MODE=true.
 * For production, replace the body of `sendEmail` with a provider call
 * (e.g. Postmark, Resend, SES) and keep the outbox disabled.
 */
export async function sendEmail(to: string, subject: string, body: string): Promise<void> {
  await db.devEmail.create({ data: { to, subject, body } });
}

export async function sendVerificationEmail(to: string, token: string): Promise<void> {
  const link = `${APP_URL}/verify/${token}`;
  await sendEmail(
    to,
    "Verify your university email for AustriaStart",
    `Welcome to AustriaStart!\n\nConfirm your university email address by opening this link (valid for 24 hours):\n${link}\n\nIf you did not create an account, ignore this email.`,
  );
}
