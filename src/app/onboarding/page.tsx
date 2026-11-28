import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Container } from "@/components/ui";
import { ProfileForm } from "@/components/profile-form";

export const metadata: Metadata = { title: "Set up your profile" };

export default async function OnboardingPage(props: PageProps<"/onboarding">) {
  const user = await requireUser();
  const sp = await props.searchParams;
  const profile = await db.studentProfile.findUnique({ where: { userId: user.id }, include: { university: true } });
  const programs = await db.program.findMany({ where: profile?.universityId ? { universityId: profile.universityId } : {}, orderBy: { name: "asc" } });
  return (
    <Container className="max-w-3xl py-12">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">Step 2 of 2 · {profile?.university?.name ?? "Your profile"}</p>
      <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">Tell us about your situation</h1>
      <p className="prose-text mt-3 text-muted">
        About two minutes. We use this to build your checklist and highlight relevant benefits. Only answer what you’re comfortable with — you can change it any time.
      </p>
      {typeof sp.error === "string" && <p role="alert" className="mt-5 rounded-xl bg-danger-soft p-3 text-sm text-danger">{sp.error}</p>}
      <div className="mt-8 rounded-3xl border border-line bg-surface p-6 sm:p-8">
        <ProfileForm profile={profile} programs={programs} next="dashboard" submitLabel="Create my dashboard" />
      </div>
    </Container>
  );
}
