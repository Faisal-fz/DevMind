"use client";

import { useActionState } from "react";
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
import { useFormDialog } from "@/hooks/use-form-dialog";
import { useRateLimitToast } from "@/hooks/use-rate-limit-toast";
import { GENERIC_ERROR } from "@/lib/constants/errors";

const INITIAL_STATE: ChangePasswordState = { success: false };

interface ChangePasswordFormProps {
  onSuccess: () => void;
  onPendingChange: (pending: boolean) => void;
}

function ChangePasswordForm({ onSuccess, onPendingChange }: ChangePasswordFormProps) {
  const [state, formAction, isPending] = useActionState(
    async (prevState: ChangePasswordState, formData: FormData) => {
      try {
        const result = await changePassword(prevState, formData);
        if (result.success) {
          toast.success(result.data?.message ?? "Password updated.");
          onSuccess();
        }
        return result;
      } catch {
        return { success: false, error: GENERIC_ERROR };
      } finally {
        // Always release the close lock, even if the request itself failed
        onPendingChange(false);
      }
    },
    INITIAL_STATE,
  );
  useRateLimitToast(state);

  return (
    // Locks the dialog from onSubmit: state set inside the action only shows once it's done
    <form
      action={formAction}
      onSubmit={() => onPendingChange(true)}
      className="space-y-4"
      noValidate
    >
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
  const { open, formKey, handleOpenChange, close, onPendingChange } = useFormDialog();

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
        <ChangePasswordForm key={formKey} onSuccess={close} onPendingChange={onPendingChange} />
      </DialogContent>
    </Dialog>
  );
}
