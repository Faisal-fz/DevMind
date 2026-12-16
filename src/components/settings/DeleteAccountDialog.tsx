"use client";

import { useId, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import FormAlert from "@/components/auth/FormAlert";
import { deleteAccount } from "@/actions/profile";
import { DELETE_ACCOUNT_CONFIRMATION } from "@/lib/constants/auth";
import { GENERIC_ERROR } from "@/lib/constants/errors";

export default function DeleteAccountDialog() {
  const inputId = useId();
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();
  const isConfirmed = confirmation === DELETE_ACCOUNT_CONFIRMATION;

  function handleOpenChange(open: boolean) {
    if (!open) return;
    setConfirmation("");
    setError(undefined);
  }

  function handleDelete() {
    if (!isConfirmed) return;
    setError(undefined);
    startTransition(async () => {
      try {
        // On success the action signs out and redirects, so only failures come back
        const result = await deleteAccount(confirmation);
        if (!result.success) setError(result.error);
      } catch (error) {
        // The redirect after a successful delete arrives as a thrown error
        unstable_rethrow(error);
        setError(GENERIC_ERROR);
      }
    });
  }

  return (
    <AlertDialog onOpenChange={handleOpenChange}>
      <AlertDialogTrigger render={<Button variant="destructive" />}>
        <Trash2 />
        Delete account
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <TriangleAlert />
          </AlertDialogMedia>
          <AlertDialogTitle>Delete your account?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes your account, items and collections. This can&apos;t be
            undone. A Pro subscription is cancelled right away, with no refund.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <FormAlert message={error} />}
        <div className="space-y-1.5">
          <Label htmlFor={inputId}>
            Type <span className="font-mono font-semibold">{DELETE_ACCOUNT_CONFIRMATION}</span> to
            confirm
          </Label>
          <Input
            id={inputId}
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && handleDelete()}
            autoComplete="off"
            spellCheck={false}
            disabled={isPending}
            className="h-9"
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={handleDelete}
            disabled={!isConfirmed || isPending}
          >
            {isPending ? "Deleting..." : "Delete account"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
