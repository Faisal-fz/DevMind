"use client";

import { useState, useTransition, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createCollection, updateCollection } from "@/actions/collections";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import ItemFormField from "@/components/items/ItemFormField";
import { useUpgradeToast } from "@/hooks/use-upgrade-toast";
import { COLLECTION_LIMITS } from "@/lib/validations/collections";
import type { CollectionInfo, CollectionResult } from "@/types/collections";

type FieldErrors = NonNullable<CollectionResult["fieldErrors"]>;

// What the edit form needs; CollectionInfo and CollectionSummary both fit
export type EditableCollection = Pick<CollectionInfo, "id" | "name" | "description">;

interface CollectionFormProps {
  collection?: EditableCollection;
  onSaved: () => void;
  onCancel: () => void;
  onPendingChange: (pending: boolean) => void;
}

function CollectionForm({ collection, onSaved, onCancel, onPendingChange }: CollectionFormProps) {
  const router = useRouter();
  const showUpgradeToast = useUpgradeToast();
  const [name, setName] = useState(collection?.name ?? "");
  const [description, setDescription] = useState(collection?.description ?? "");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onPendingChange(true);
    startTransition(async () => {
      try {
        const values = { name, description };
        const result = collection
          ? await updateCollection(collection.id, values)
          : await createCollection(values);
        if (!result.success) {
          setFieldErrors(result.fieldErrors ?? {});
          if (result.upgradeRequired && result.error) showUpgradeToast(result.error);
          else toast.error(result.error ?? "Couldn't save this collection.");
          return;
        }
        toast.success(collection ? "Collection updated" : "Collection created");
        onSaved();
        router.refresh();
      } catch {
        toast.error("Couldn't save this collection. Please try again.");
      } finally {
        // Always release the close lock, even if the request itself failed
        onPendingChange(false);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <ItemFormField label="Name" error={fieldErrors.name}>
        {(props) => (
          <Input
            {...props}
            required
            autoFocus
            maxLength={COLLECTION_LIMITS.name}
            placeholder="e.g. React Patterns"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        )}
      </ItemFormField>

      <ItemFormField label="Description" error={fieldErrors.description}>
        {(props) => (
          <Textarea
            {...props}
            rows={3}
            maxLength={COLLECTION_LIMITS.description}
            placeholder="What goes in this collection?"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        )}
      </ItemFormField>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending || name.trim() === ""}>
          {isPending ? "Saving..." : collection ? "Save" : "Create collection"}
        </Button>
      </DialogFooter>
    </form>
  );
}

interface CollectionDialogProps {
  // The collection to edit; leave out to create one
  collection?: EditableCollection;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Controlled create/edit dialog, opened by a button or a card's menu
export default function CollectionDialog({ collection, open, onOpenChange }: CollectionDialogProps) {
  const [isPending, setIsPending] = useState(false);
  // Remount the form on every open so the previous values and errors are cleared
  const [formKey, setFormKey] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setFormKey((key) => key + 1);
  }

  function handleOpenChange(nextOpen: boolean) {
    // Don't let the dialog close mid-save
    if (!nextOpen && isPending) return;
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{collection ? "Edit collection" : "New collection"}</DialogTitle>
          <DialogDescription>
            {collection
              ? "Change the collection's name or description."
              : "Group related items together."}
          </DialogDescription>
        </DialogHeader>
        <CollectionForm
          key={formKey}
          collection={collection}
          onSaved={() => onOpenChange(false)}
          onCancel={() => onOpenChange(false)}
          onPendingChange={setIsPending}
        />
      </DialogContent>
    </Dialog>
  );
}
