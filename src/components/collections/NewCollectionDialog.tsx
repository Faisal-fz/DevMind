"use client";

import { useState, useTransition, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { FolderPlus } from "lucide-react";
import { toast } from "sonner";
import { createCollection } from "@/actions/collections";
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
import { Textarea } from "@/components/ui/textarea";
import ItemFormField from "@/components/items/ItemFormField";
import { COLLECTION_LIMITS } from "@/lib/validations/collections";
import type { CollectionResult } from "@/types/collections";

type FieldErrors = NonNullable<CollectionResult["fieldErrors"]>;

interface NewCollectionFormProps {
  onCreated: () => void;
  onCancel: () => void;
  onPendingChange: (pending: boolean) => void;
}

function NewCollectionForm({ onCreated, onCancel, onPendingChange }: NewCollectionFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onPendingChange(true);
    startTransition(async () => {
      try {
        const result = await createCollection({ name, description });
        if (!result.success) {
          setFieldErrors(result.fieldErrors ?? {});
          toast.error(result.error ?? "Couldn't create this collection.");
          return;
        }
        toast.success("Collection created");
        onCreated();
        router.refresh();
      } catch {
        toast.error("Couldn't create this collection. Please try again.");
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
          {isPending ? "Creating..." : "Create collection"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function NewCollectionDialog() {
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
      <DialogTrigger
        render={<Button variant="outline" size="lg" aria-label="New Collection" />}
      >
        <FolderPlus />
        <span className="hidden md:inline">New Collection</span>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New collection</DialogTitle>
          <DialogDescription>Group related items together.</DialogDescription>
        </DialogHeader>
        <NewCollectionForm
          key={openCount}
          onCreated={() => setOpen(false)}
          onCancel={() => setOpen(false)}
          onPendingChange={setIsPending}
        />
      </DialogContent>
    </Dialog>
  );
}
