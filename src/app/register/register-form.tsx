"use client";

import { useActionState } from "react";
import Link from "next/link";
import { register } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { btn } from "@/components/ui";

export function RegisterForm({ universities }: { universities: { slug: string; name: string; domains: string[] }[] }) {
  const [state, action] = useActionState(register, undefined);
  return (
    <form action={action} className="space-y-5" noValidate>
      {state?.error && (
        <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm font-medium text-danger">
          {state.error}
        </p>
      )}
      <div>
        <label htmlFor="university" className="label">University</label>
        <select id="university" name="university" className="field" defaultValue={state?.values?.university || universities[0]?.slug} required>
          {universities.map((u) => (
            <option key={u.slug} value={u.slug}>{u.name}</option>
          ))}
        </select>
        <p className="hint">More Austrian universities will be added. Starting with the University of Klagenfurt.</p>
      </div>
      <div>
        <label htmlFor="name" className="label">Your name</label>
        <input id="name" name="name" autoComplete="name" className="field" required maxLength={80} defaultValue={state?.values?.name} />
      </div>
      <div>
        <label htmlFor="email" className="label">University email</label>
        <input id="email" name="email" type="email" autoComplete="email" className="field" required defaultValue={state?.values?.email} placeholder={universities[0]?.domains[0] ? `name@${universities[0].domains[0]}` : "name@university"} />
        <p className="hint">We send a verification link. A verified email confirms your address — it does not prove active enrolment.</p>
      </div>
      <div>
        <label htmlFor="password" className="label">Create an AustriaStart password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={10} className="field" required />
        <p className="hint">At least 10 characters. <strong>Never use your university portal password here.</strong></p>
      </div>
      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" name="consent" className="mt-1 h-4 w-4" required defaultChecked={state?.values?.consent === "on"} />
        <span>
          I have read the <Link href="/privacy" className="font-semibold underline">privacy notice</Link>. I understand AustriaStart provides information, not legal advice.
        </span>
      </label>
      <SubmitButton className={`${btn.primary} w-full`} pendingText="Creating account…">Create account</SubmitButton>
    </form>
  );
}
