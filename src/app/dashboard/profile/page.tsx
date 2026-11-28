import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteAccount } from "@/app/actions/student";
import { Card, btn } from "@/components/ui";
import { ProfileForm } from "@/components/profile-form";

export const metadata: Metadata = { title: "Profile & privacy" };

export default async function ProfilePage(props: PageProps<"/dashboard/profile">) {
  const user = await requireUser();
  const sp = await props.searchParams;
  const profile = await db.studentProfile.findUnique({ where: { userId: user.id }, include: { university: true } });
  const programs = await db.program.findMany({ where: profile?.universityId ? { universityId: profile.universityId } : {}, orderBy: { name: "asc" } });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Profile &amp; privacy</h1>
        <p className="mt-1 text-sm text-muted">
          {user.email} · {user.universityEmailVerified ? "university email verified" : "email not verified"} · {profile?.university?.name ?? "no university"}
        </p>
        <p className="mt-1 text-xs text-muted">A verified university email confirms your address — not active enrolment.</p>
      </div>
      {sp.saved && <p className="rounded-xl bg-ok-soft p-3 text-sm text-ok">Saved. Your checklist was updated.</p>}
      {typeof sp.error === "string" && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{sp.error}</p>}
      <Card className="sm:p-8">
        <ProfileForm profile={profile} programs={programs} next="profile" submitLabel="Save and update checklist" />
      </Card>
      <Card>
        <h2 className="text-xl font-semibold">Your data</h2>
        <p className="mt-1 text-sm text-muted">Download everything AustriaStart stores about you (GDPR Art. 15 / 20), or delete your account and all data permanently.</p>
        <a href="/api/me/export" className={`${btn.secondary} mt-4`}>Download my data (JSON)</a>
        <form action={deleteAccount} className="mt-6 flex flex-wrap items-end gap-3 border-t border-line pt-5">
          <div>
            <label htmlFor="confirm" className="label">Type DELETE to confirm</label>
            <input id="confirm" name="confirm" className="field !w-48" autoComplete="off" />
          </div>
          <button className={btn.danger}>Delete my account</button>
        </form>
      </Card>
    </div>
  );
}
