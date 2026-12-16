"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteItem } from "@/actions/items";
import ConfirmDialog from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";

interface DeleteItemDialogProps {
  itemId: string;
  itemTitle: string;
  onDeleted: () => void;
}

export default function DeleteItemDialog({ itemId, itemTitle, onDeleted }: DeleteItemDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  function handleSuccess() {
    onDeleted();
    toast.success("Item deleted");
    router.refresh();
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          variant="ghost"
          size="icon"
          aria-label="Delete item"
          className="text-destructive max-sm:size-10 hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 />
        </Button>
      }
      title="Delete this item?"
      description={
        <>
          <span className="font-medium break-words text-foreground">{itemTitle}</span> will be
          permanently deleted. This can&apos;t be undone.
        </>
      }
      confirmLabel="Delete"
      pendingLabel="Deleting..."
      action={() => deleteItem(itemId)}
      onSuccess={handleSuccess}
      errorMessage="Couldn't delete this item. Please try again."
    />
  );
}
