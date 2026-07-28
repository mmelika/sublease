"use client";

import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { resendVerificationAction, type ActionState } from "../(auth)/actions";
import { Button } from "@/components/ui/button";

const initial: ActionState = {};

export function ResendForm() {
  const email = useSearchParams().get("email") ?? "";
  const [state, formAction, pending] = useActionState(resendVerificationAction, initial);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="email" value={email} />
      {state.notice && (
        <p className="text-sm text-emerald-600" role="status">
          {state.notice}
        </p>
      )}
      {state.error && (
        <p className="text-sm text-destructive" role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" variant="outline" disabled={pending || !email} className="w-full">
        {pending ? "Sending…" : "Resend verification email"}
      </Button>
    </form>
  );
}
