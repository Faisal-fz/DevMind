"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import NewItemForm from "@/components/items/NewItemForm";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { CreatableItemType } from "@/lib/constants/item-types";
import type { FolderOption } from "@/types/folders";

interface NewItemDialogProps {
  // Type selected when the dialog opens; the user can still switch it
  defaultType?: CreatableItemType;
  // Types to offer; defaults to every creatable type
  types?: readonly CreatableItemType[];
  // Folder selected when the dialog opens (files and images only)
  defaultFolder?: FolderOption;
  label?: string;
  // Shown instead of the label on small screens; without it only the + icon shows there
  shortLabel?: string;
  // Types shown with a lock that can't be picked; decided on the server (see NewItemButton)
  lockedTypes?: readonly CreatableItemType[];
  // Trigger can't be clicked, e.g. while the server is still checking the plan
  disabled?: boolean;
}

const NO_LOCKED_TYPES: readonly CreatableItemType[] = [];

export default function NewItemDialog({
  defaultType = "snippet",
  types,
  defaultFolder,
  label = "New Item",
  shortLabel,
  lockedTypes = NO_LOCKED_TYPES,
  disabled = false,
}: NewItemDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  // Remount the form on every open so the previous values and errors are cleared
  const [openCount, setOpenCount] = useState(0);

  function handleOpenChange(nextOpen: boolean) {
    // Don't let the dialog close mid-save
    if (!nextOpen && isPending) return;
    setOpen(nextOpen);
    if (nextOpen) setOpenCount((count) => count + 1);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button size="lg" aria-label={label} disabled={disabled} />}>
        <Plus />
        {shortLabel && <span className="md:hidden">{shortLabel}</span>}
        <span className="hidden md:inline">{label}</span>
      </DialogTrigger>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New item</DialogTitle>
          <DialogDescription>Choose a type, then fill in the details.</DialogDescription>
        </DialogHeader>
        <NewItemForm
          key={openCount}
          defaultType={defaultType}
          types={types}
          lockedTypes={lockedTypes}
          defaultFolder={defaultFolder}
          onCreated={() => setOpen(false)}
          onCancel={() => setOpen(false)}
          onPendingChange={setIsPending}
        />
      </DialogContent>
    </Dialog>
  );
}
