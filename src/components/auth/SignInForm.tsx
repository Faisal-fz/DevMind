"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import FormField from "@/components/auth/FormField";
import FormAlert from "@/components/auth/FormAlert";
import ResendVerificationButton from "@/components/auth/ResendVerificationButton";
import { signInWithCredentials, type SignInState } from "@/actions/auth";
import { useRateLimitToast } from "@/hooks/use-rate-limit-toast";

interface SignInFormProps {
  callbackUrl?: string;
}

const INITIAL_STATE: SignInState = {};

export default function SignInForm({ callbackUrl }: SignInFormProps) {
  const [state, formAction, isPending] = useActionState(signInWithCredentials, INITIAL_STATE);
  useRateLimitToast(state);

  return (
    <div className="space-y-4">
      {state.error && !state.rateLimited && <FormAlert message={state.error} />}
      {state.unverified && state.email && (
        <ResendVerificationButton key={state.email} email={state.email} />
      )}
      <form action={formAction} className="space-y-4" noValidate>
        {callbackUrl && <input type="hidden" name="callbackUrl" value={callbackUrl} />}
        <FormField
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          defaultValue={state.email}
          error={state.fieldErrors?.email}
          required
        />
        <FormField
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          error={state.fieldErrors?.password}
          labelAction={
            <Link
              href="/forgot-password"
              // The ::after makes the tap area taller without moving the layout
              className="relative text-xs text-muted-foreground after:absolute after:-inset-x-2 after:-top-4 after:-bottom-1.5 hover:text-foreground hover:underline"
            >
              Forgot password?
            </Link>
          }
          required
        />
        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </div>
  );
}
