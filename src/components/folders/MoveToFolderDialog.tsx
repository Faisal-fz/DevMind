"use client";

import { useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ItemFormField from "@/components/items/ItemFormField";
import FolderSelect from "@/components/folders/FolderSelect";
import { useFolderOptions } from "@/hooks/use-folder-options";
import { useMoveItems } from "@/hooks/use-move-items";
import { formatFolderCount } from "@/lib/constants/folders";

interface MoveToFolderFormProps {
  itemIds: string[];
  // The folder the items are in now (on a folder page); left out of the list
  currentFolderId?: string;
  onDone: () => void;
  onPendingChange: (pending: boolean) => void;
}

function getHint(error: string | null, count: number | undefined, canUnfile: boolean) {
  if (error) return error;
  if (count === 0 && !canUnfile) return "Create a folder first.";
  return undefined;
}

function MoveToFolderForm({ itemIds, currentFolderId, onDone, onPendingChange }: MoveToFolderFormProps) {
  const { folders, error } = useFolderOptions(true);
  const { moveItems, isPending } = useMoveItems();
  const [folderId, setFolderId] = useState("");
  const options = folders?.filter((folder) => folder.id !== currentFolderId) ?? null;
  // Items outside folders can't be moved to "No folder"
  const canUnfile = currentFolderId !== undefined;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = options?.find((folder) => folder.id === folderId) ?? null;
    onPendingChange(true);
    moveItems(itemIds, target)
      .then((moved) => {
        if (moved) onDone();
      })
      .finally(() => onPendingChange(false));
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <ItemFormField label="Folder" hint={getHint(error, options?.length, canUnfile)}>
        {(props) => (
          <FolderSelect
            {...props}
            value={folderId}
            onChange={setFolderId}
            folders={options}
            disabled={isPending}
          />
        )}
      </ItemFormField>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending || (folderId === "" && !canUnfile)}>
          {isPending ? "Moving..." : "Move"}
        </Button>
      </DialogFooter>
    </form>
  );
}

interface MoveToFolderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  itemIds: string[];
  currentFolderId?: string;
}

export default function MoveToFolderDialog({
  open,
  onOpenChange,
  itemIds,
  currentFolderId,
}: MoveToFolderDialogProps) {
  const [isPending, setIsPending] = useState(false);
  // Remount the form on every open so the folder list is fresh and the choice reset
  const [openCount, setOpenCount] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpenCount((count) => count + 1);
  }

  function handleOpenChange(nextOpen: boolean) {
    // Don't let the dialog close mid-move
    if (!nextOpen && isPending) return;
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Move to folder</DialogTitle>
          <DialogDescription>
            Move {formatFolderCount(itemIds.length, "item")} to another folder.
          </DialogDescription>
        </DialogHeader>
        <MoveToFolderForm
          key={openCount}
          itemIds={itemIds}
          currentFolderId={currentFolderId}
          onDone={() => onOpenChange(false)}
          onPendingChange={setIsPending}
        />
      </DialogContent>
    </Dialog>
  );
}
