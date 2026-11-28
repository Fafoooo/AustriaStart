import "server-only";
import { db } from "./db";
import { APP_URL, DEMO_MODE } from "./config";

/**
 * Email delivery.
 * - DEMO_MODE="true": messages go to the development outbox (DevEmail), shown at /dev-mailbox.
 * - Otherwise: no provider is configured, so nothing is stored or sent and an error is logged.
 *   Verification emails cannot be delivered until a provider is plugged in.
 *
 * TODO(prod): integrate a real provider here (e.g. Postmark, Resend, SES) and keep the outbox disabled.
 *
 * Returns true when the message was handed to a delivery channel.
 */
export async function sendEmail(to: string, subject: string, body: string): Promise<boolean> {
  if (DEMO_MODE) {
    await db.devEmail.create({ data: { to, subject, body } });
    return true;
  }
  // Never log the address or the body: it contains a one-time verification link.
  console.error(`[email] No email provider configured (DEMO_MODE is not "true"). Message not sent: "${subject}".`);
  return false;
}

export async function sendVerificationEmail(to: string, token: string): Promise<boolean> {
  const link = `${APP_URL}/verify/${token}`;
  return sendEmail(
    to,
    "Verify your university email for AustriaStart",
    `Welcome to AustriaStart!\n\nConfirm your university email address by opening this link (valid for 24 hours):\n${link}\n\nIf you did not create an account, ignore this email.`,
  );
}
