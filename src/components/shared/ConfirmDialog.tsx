"use client";

import { useTransition, type ReactElement, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { toast } from "sonner";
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

interface ActionResult {
  success: boolean;
  error?: string;
}

interface ConfirmDialogProps<Result extends ActionResult> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // The button that opens the dialog; leave out when something else opens it
  trigger?: ReactElement;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  pendingLabel: string;
  cancelLabel?: string;
  action: () => Promise<Result>;
  // Called once the dialog is closed
  onSuccess: (result: Result) => void;
  // Shown when the request fails or the action gives no error of its own
  errorMessage: string;
  // Extra choices between the description and the buttons
  children?: (isPending: boolean) => ReactNode;
}

// Asks before a destructive action. The dialog stays open while the action runs and when it
// fails, so it can be tried again.
export default function ConfirmDialog<Result extends ActionResult>({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  confirmLabel,
  pendingLabel,
  cancelLabel = "Cancel",
  action,
  onSuccess,
  errorMessage,
  children,
}: ConfirmDialogProps<Result>) {
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    if (isPending) return;
    onOpenChange(nextOpen);
  }

  function handleConfirm() {
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.success) {
          toast.error(result.error ?? errorMessage);
          return;
        }
        onOpenChange(false);
        onSuccess(result);
      } catch {
        toast.error(errorMessage);
      }
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      {trigger && <AlertDialogTrigger render={trigger} />}
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <TriangleAlert />
          </AlertDialogMedia>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children?.(isPending)}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={handleConfirm} disabled={isPending}>
            {isPending ? pendingLabel : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
