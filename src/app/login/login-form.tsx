"use client";

import { useActionState } from "react";
import { login } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { btn } from "@/components/ui";

export function LoginForm() {
  const [state, action] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-5">
      {state?.error && (
        <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm font-medium text-danger">{state.error}</p>
      )}
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" className="field" required defaultValue={state?.values?.email} />
      </div>
      <div>
        <label htmlFor="password" className="label">AustriaStart password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" className="field" required />
      </div>
      <SubmitButton className={`${btn.primary} w-full`} pendingText="Signing in…">Sign in</SubmitButton>
    </form>
  );
}
