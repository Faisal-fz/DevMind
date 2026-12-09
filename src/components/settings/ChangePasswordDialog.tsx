"use client";

import { useActionState, useState } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import FormField from "@/components/auth/FormField";
import FormAlert from "@/components/auth/FormAlert";
import { changePassword, type ChangePasswordState } from "@/actions/profile";
import { useRateLimitToast } from "@/hooks/use-rate-limit-toast";

const INITIAL_STATE: ChangePasswordState = { success: false };

interface ChangePasswordFormProps {
  onSuccess: () => void;
}

function ChangePasswordForm({ onSuccess }: ChangePasswordFormProps) {
  const [state, formAction, isPending] = useActionState(
    async (prevState: ChangePasswordState, formData: FormData) => {
      const result = await changePassword(prevState, formData);
      if (result.success) {
        toast.success(result.data?.message ?? "Password updated.");
        onSuccess();
      }
      return result;
    },
    INITIAL_STATE,
  );
  useRateLimitToast(state);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.error && !state.rateLimited && <FormAlert message={state.error} />}
      <FormField
        name="currentPassword"
        label="Current password"
        type="password"
        autoComplete="current-password"
        error={state.fieldErrors?.currentPassword}
        required
      />
      <FormField
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        error={state.fieldErrors?.password}
        required
      />
      <FormField
        name="confirmPassword"
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        error={state.fieldErrors?.confirmPassword}
        required
      />
      <Button type="submit" size="lg" className="w-full" disabled={isPending}>
        {isPending ? "Updating..." : "Update password"}
      </Button>
    </form>
  );
}

export default function ChangePasswordDialog() {
  const [open, setOpen] = useState(false);
  // Remount the form on every open so old errors don't linger
  const [openCount, setOpenCount] = useState(0);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) setOpenCount((count) => count + 1);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button variant="outline" />}>
        <KeyRound />
        Change password
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>Enter your current password, then choose a new one.</DialogDescription>
        </DialogHeader>
        <ChangePasswordForm key={openCount} onSuccess={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
