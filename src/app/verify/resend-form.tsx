"use client";

import { useActionState } from "react";
import { resendVerification } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { btn } from "@/components/ui";

export function ResendForm() {
  const [state, action] = useActionState(resendVerification, undefined);
  return (
    <form action={action}>
      {state?.ok && <p className="mb-3 text-sm text-ok">{state.ok}</p>}
      {state?.error && <p className="mb-3 text-sm text-danger">{state.error}</p>}
      <SubmitButton className={btn.secondary} pendingText="Sending…">Resend verification email</SubmitButton>
    </form>
  );
}
