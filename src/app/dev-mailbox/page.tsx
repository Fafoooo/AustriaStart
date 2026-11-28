import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { DEMO_MODE } from "@/lib/config";
import { getCurrentUser } from "@/lib/auth";
import { Container, DemoBanner, EmptyState, formatDate } from "@/components/ui";

export const metadata: Metadata = { title: "Development mailbox", robots: { index: false } };

function linkify(body: string) {
  return body.split(/(https?:\/\/\S+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} href={part} className="break-all font-semibold text-legal underline">{part}</a>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

export default async function DevMailbox() {
  if (!DEMO_MODE) notFound();
  const user = await getCurrentUser();
  // Only show the signed-in user's own emails (admins see all) — even in demo mode.
  const emails = user
    ? await db.devEmail.findMany({ where: user.role === "ADMIN" ? {} : { to: user.email }, orderBy: { createdAt: "desc" }, take: 20 })
    : [];
  return (
    <Container className="max-w-3xl space-y-6 py-12">
      <h1 className="text-3xl font-semibold">Development mailbox</h1>
      <DemoBanner>This outbox replaces a real email provider in demo mode. It is disabled when DEMO_MODE=false.</DemoBanner>
      {emails.length === 0 ? (
        <EmptyState title="No emails yet">Sign in and register to receive a verification email here.</EmptyState>
      ) : (
        <ul className="space-y-4">
          {emails.map((e) => (
            <li key={e.id} className="rounded-2xl border border-line bg-surface p-5">
              <p className="text-xs text-muted">To {e.to} · {formatDate(e.createdAt)}</p>
              <p className="mt-1 font-semibold">{e.subject}</p>
              <p className="mt-3 whitespace-pre-line text-sm">{linkify(e.body)}</p>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
