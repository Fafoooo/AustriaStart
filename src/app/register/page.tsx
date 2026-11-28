import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { parseJson } from "@/lib/json";
import { Container } from "@/components/ui";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Create your account" };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  const universities = await db.university.findMany({ orderBy: { name: "asc" } });
  return (
    <Container className="grid gap-10 py-12 lg:grid-cols-[1fr_440px]">
      <div className="max-w-lg">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Get started</p>
        <h1 className="mt-2 text-4xl font-semibold">Create your student account</h1>
        <p className="prose-text mt-4 text-muted">
          Register with your official university email. You’ll get a personalised checklist, an academic dashboard and answers that take your situation into account.
        </p>
        <ul className="mt-8 space-y-4 text-sm">
          {[
            "We never ask for your university portal password and never log in to university systems on your behalf.",
            "Academic data comes from your own transcript upload or manual entry — you can delete it any time.",
            "Only the information needed for guidance is collected. Optional fields stay optional.",
          ].map((t) => (
            <li key={t} className="flex gap-3">
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-ok" aria-hidden />
              {t}
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-3xl border border-line bg-surface p-6 sm:p-8">
        <RegisterForm universities={universities.map((u) => ({ slug: u.slug, name: u.name, domains: parseJson<string[]>(u.studentEmailDomains, []) }))} />
        <p className="mt-6 text-center text-sm text-muted">
          Already registered? <Link href="/login" className="font-semibold text-ink underline">Sign in</Link>
        </p>
      </div>
    </Container>
  );
}
