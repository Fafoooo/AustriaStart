import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MailCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { DEMO_MODE } from "@/lib/config";
import { Container, DemoBanner } from "@/components/ui";
import { ResendForm } from "./resend-form";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyPage(props: PageProps<"/verify">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.emailVerifiedAt) redirect("/onboarding");
  const sp = await props.searchParams;
  return (
    <Container className="max-w-xl py-16">
      <div className="rounded-3xl border border-line bg-surface p-8 text-center">
        <MailCheck size={40} className="mx-auto text-accent" aria-hidden />
        <h1 className="mt-4 text-3xl font-semibold">Check your university inbox</h1>
        <p className="mt-3 text-muted">
          We sent a verification link to <strong className="text-ink">{user.email}</strong>. Open it to confirm your university email and continue.
        </p>
        {!DEMO_MODE && (
          <p role="alert" className="mt-4 rounded-xl bg-warn-soft p-3 text-sm text-warn">
            Email delivery is not configured on this server yet, so the verification email could not be sent. Please contact the AustriaStart team.
          </p>
        )}
        {sp.error === "invalid" && <p role="alert" className="mt-4 rounded-xl bg-danger-soft p-3 text-sm text-danger">That link is invalid or has expired. Request a new one.</p>}
        <div className="mt-6"><ResendForm /></div>
      </div>
      {DEMO_MODE && (
        <div className="mt-6">
          <DemoBanner>
            No email provider is configured in demo mode. Open the <Link href="/dev-mailbox" className="font-bold underline">development mailbox</Link> to see the
            verification email.
          </DemoBanner>
        </div>
      )}
    </Container>
  );
}
