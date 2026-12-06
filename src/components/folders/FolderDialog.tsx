"use client";

import { useState, useTransition, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { FolderPlus, Pencil } from "lucide-react";
import { toast } from "sonner";
import { createFolder, updateFolder } from "@/actions/folders";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import ItemFormField from "@/components/items/ItemFormField";
import FolderColorPicker from "@/components/folders/FolderColorPicker";
import {
  DEFAULT_FOLDER_COLOR,
  FOLDER_NAME_MAX_LENGTH,
  isFolderColor,
  type FolderColor,
} from "@/lib/constants/folders";
import type { FolderInfo, FolderResult } from "@/types/folders";

type FieldErrors = NonNullable<FolderResult["fieldErrors"]>;

interface FolderFormProps {
  folder?: FolderInfo;
  onSaved: () => void;
  onCancel: () => void;
  onPendingChange: (pending: boolean) => void;
}

function FolderForm({ folder, onSaved, onCancel, onPendingChange }: FolderFormProps) {
  const router = useRouter();
  const [name, setName] = useState(folder?.name ?? "");
  const [color, setColor] = useState<FolderColor>(
    folder && isFolderColor(folder.color) ? folder.color : DEFAULT_FOLDER_COLOR,
  );
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onPendingChange(true);
    startTransition(async () => {
      try {
        const values = { name, color };
        const result = folder ? await updateFolder(folder.id, values) : await createFolder(values);
        if (!result.success) {
          setFieldErrors(result.fieldErrors ?? {});
          toast.error(result.error ?? "Couldn't save this folder.");
          return;
        }
        toast.success(folder ? "Folder updated" : "Folder created");
        onSaved();
        router.refresh();
      } catch {
        toast.error("Couldn't save this folder. Please try again.");
      } finally {
        // Always release the close lock, even if the request itself failed
        onPendingChange(false);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <ItemFormField label="Name" error={fieldErrors.name}>
        {(props) => (
          <Input
            {...props}
            required
            autoFocus
            maxLength={FOLDER_NAME_MAX_LENGTH}
            placeholder="e.g. Screenshots"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        )}
      </ItemFormField>

      <FolderColorPicker value={color} onChange={setColor} error={fieldErrors.color} />

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending || name.trim() === ""}>
          {isPending ? "Saving..." : folder ? "Save" : "Create folder"}
        </Button>
      </DialogFooter>
    </form>
  );
}

interface FolderDialogProps {
  // The folder to edit; leave out to create one
  folder?: FolderInfo;
}

// "New Folder" button and dialog, or an icon button to rename/recolor an existing folder
export default function FolderDialog({ folder }: FolderDialogProps) {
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
      {folder ? (
        <DialogTrigger render={<Button variant="ghost" size="icon" aria-label="Edit folder" />}>
          <Pencil />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button variant="outline" size="lg" aria-label="New Folder" />}>
          <FolderPlus />
          <span className="hidden md:inline">New Folder</span>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{folder ? "Edit folder" : "New folder"}</DialogTitle>
          <DialogDescription>
            {folder ? "Rename the folder or change its color." : "Group your files and images."}
          </DialogDescription>
        </DialogHeader>
        <FolderForm
          key={openCount}
          folder={folder}
          onSaved={() => setOpen(false)}
          onCancel={() => setOpen(false)}
          onPendingChange={setIsPending}
        />
      </DialogContent>
    </Dialog>
  );
}
