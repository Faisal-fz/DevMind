"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { deleteCollection } from "@/actions/collections";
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
} from "@/components/ui/alert-dialog";

interface DeleteCollectionDialogProps {
  collectionId: string;
  collectionName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Where to go once the collection page no longer exists; leave out to stay and refresh
  redirectTo?: string;
}

export default function DeleteCollectionDialog({
  collectionId,
  collectionName,
  open,
  onOpenChange,
  redirectTo,
}: DeleteCollectionDialogProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    // Keep the dialog open while the delete is in flight
    if (isPending) return;
    onOpenChange(nextOpen);
  }

  function handleDelete() {
    startTransition(async () => {
      try {
        const result = await deleteCollection(collectionId);
        if (!result.success) {
          toast.error(result.error ?? "Couldn't delete this collection.");
          return;
        }
        onOpenChange(false);
        toast.success("Collection deleted");
        if (redirectTo) router.replace(redirectTo);
        router.refresh();
      } catch {
        toast.error("Couldn't delete this collection. Please try again.");
      }
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <TriangleAlert />
          </AlertDialogMedia>
          <AlertDialogTitle>Delete this collection?</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium break-words text-foreground">{collectionName}</span> will
            be deleted. Its items are kept, they just won&apos;t be in this collection anymore.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={handleDelete} disabled={isPending}>
            {isPending ? "Deleting..." : "Delete collection"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
