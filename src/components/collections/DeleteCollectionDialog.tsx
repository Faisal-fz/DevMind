"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { deleteCollection } from "@/actions/collections";
import ConfirmDialog from "@/components/shared/ConfirmDialog";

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

  function handleSuccess() {
    toast.success("Collection deleted");
    if (redirectTo) router.replace(redirectTo);
    router.refresh();
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Delete this collection?"
      description={
        <>
          <span className="font-medium break-words text-foreground">{collectionName}</span> will be
          deleted. Its items are kept, they just won&apos;t be in this collection anymore.
        </>
      }
      confirmLabel="Delete collection"
      pendingLabel="Deleting..."
      action={() => deleteCollection(collectionId)}
      onSuccess={handleSuccess}
      errorMessage="Couldn't delete this collection. Please try again."
    />
  );
}
