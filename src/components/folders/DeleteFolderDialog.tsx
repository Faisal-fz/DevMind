"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { deleteFolder } from "@/actions/folders";
import { Button } from "@/components/ui/button";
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
import { formatFolderCount } from "@/lib/constants/folders";

interface DeleteFolderDialogProps {
  folderId: string;
  folderName: string;
  // Files and images in the folder, for the "delete them too" option
  itemCount: number;
  // Where to go once the folder page no longer exists
  redirectTo: string;
}

interface DeleteChoiceProps {
  name: string;
  checked: boolean;
  onChange: () => void;
  disabled: boolean;
  title: string;
  description: string;
  destructive?: boolean;
}

function DeleteChoice({
  name,
  checked,
  onChange,
  disabled,
  title,
  description,
  destructive,
}: DeleteChoiceProps) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors duration-150 has-focus-visible:ring-2 has-focus-visible:ring-ring/50",
        checked
          ? destructive
            ? "border-destructive/50 bg-destructive/10"
            : "border-foreground/30 bg-muted/50"
          : "hover:bg-muted/50",
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className={cn("mt-0.5", destructive ? "accent-destructive" : "accent-foreground")}
      />
      <span className="space-y-0.5">
        <span className={cn("block text-sm font-medium", destructive && "text-destructive")}>
          {title}
        </span>
        <span className="block text-xs text-muted-foreground">{description}</span>
      </span>
    </label>
  );
}

export default function DeleteFolderDialog({
  folderId,
  folderName,
  itemCount,
  redirectTo,
}: DeleteFolderDialogProps) {
  const router = useRouter();
  // Unique radio name: Next keeps previously visited routes mounted (hidden)
  const choiceName = useId();
  const [open, setOpen] = useState(false);
  const [deleteItems, setDeleteItems] = useState(false);
  const [isPending, startTransition] = useTransition();
  const items = formatFolderCount(itemCount, "item");

  function handleOpenChange(nextOpen: boolean) {
    // Keep the dialog open while the delete is in flight
    if (isPending) return;
    setOpen(nextOpen);
    // Always start from the safe choice
    if (nextOpen) setDeleteItems(false);
  }

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteFolder(folderId, { deleteItems });
      if (!result.success) {
        toast.error(result.error ?? "Couldn't delete this folder.");
        return;
      }
      setOpen(false);
      const deleted = result.data?.deletedItems ?? 0;
      toast.success(
        deleted > 0 ? `Folder and ${formatFolderCount(deleted, "item")} deleted` : "Folder deleted",
      );
      router.replace(redirectTo);
      router.refresh();
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Delete folder"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          />
        }
      >
        <Trash2 />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <TriangleAlert />
          </AlertDialogMedia>
          <AlertDialogTitle>Delete this folder?</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="font-medium break-words text-foreground">{folderName}</span> will be
            deleted.
            {itemCount === 0
              ? " It's empty, so no items are affected."
              : ` It has ${items}. Choose what happens to them.`}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {itemCount > 0 && (
          <fieldset className="space-y-2">
            <legend className="sr-only">What happens to the folder&apos;s items</legend>
            <DeleteChoice
              name={choiceName}
              checked={!deleteItems}
              onChange={() => setDeleteItems(false)}
              disabled={isPending}
              title="Keep items"
              description="Move them out of the folder."
            />
            <DeleteChoice
              name={choiceName}
              checked={deleteItems}
              onChange={() => setDeleteItems(true)}
              disabled={isPending}
              destructive
              title={`Delete folder and its ${items}`}
              description="The items and their files are deleted for good."
            />
          </fieldset>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={handleDelete} disabled={isPending}>
            {isPending ? "Deleting..." : deleteItems ? `Delete folder and ${items}` : "Delete folder"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
