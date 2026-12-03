"use client";

import { useState, useTransition, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { createItem } from "@/actions/items";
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
import ItemTypeSelector from "@/components/items/ItemTypeSelector";
import CodeEditor from "@/components/shared/CodeEditor";
import MarkdownEditor from "@/components/shared/MarkdownEditor";
import {
  hasContentField,
  hasLanguageField,
  hasUrlField,
  isCodeItemType,
  type CreatableItemType,
} from "@/lib/constants/item-types";
import { parseTagsInput, type CreateItemInput } from "@/lib/validations/items";
import type { CreateItemResult } from "@/types/items";

type FieldErrors = NonNullable<CreateItemResult["fieldErrors"]>;

interface FormValues {
  title: string;
  description: string;
  content: string;
  url: string;
  language: string;
  tags: string;
}

const EMPTY_VALUES: FormValues = {
  title: "",
  description: "",
  content: "",
  url: "",
  language: "",
  tags: "",
};

// Only the fields the selected type shows are sent, so switching types doesn't save hidden values
function toPayload(type: CreatableItemType, values: FormValues): CreateItemInput {
  return {
    type,
    title: values.title,
    description: values.description,
    content: hasContentField(type) ? values.content : undefined,
    language: hasLanguageField(type) ? values.language : undefined,
    url: hasUrlField(type) ? values.url : undefined,
    tags: parseTagsInput(values.tags),
  };
}

function canSubmit(type: CreatableItemType, values: FormValues): boolean {
  if (values.title.trim() === "") return false;
  return !hasUrlField(type) || values.url.trim() !== "";
}

interface NewItemFormProps {
  defaultType: CreatableItemType;
  onCreated: () => void;
  onCancel: () => void;
  onPendingChange: (pending: boolean) => void;
}

function NewItemForm({ defaultType, onCreated, onCancel, onPendingChange }: NewItemFormProps) {
  const router = useRouter();
  const [type, setType] = useState<CreatableItemType>(defaultType);
  const [values, setValues] = useState(EMPTY_VALUES);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();

  function setValue(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onPendingChange(true);
    startTransition(async () => {
      try {
        const result = await createItem(toPayload(type, values));
        if (!result.success) {
          setFieldErrors(result.fieldErrors ?? {});
          toast.error(result.error ?? "Couldn't create this item.");
          return;
        }
        toast.success("Item created");
        onCreated();
        router.refresh();
      } catch {
        toast.error("Couldn't create this item. Please try again.");
      } finally {
        // Always release the close lock, even if the request itself failed
        onPendingChange(false);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-col gap-4" noValidate>
      <div className="-mx-4 min-h-0 space-y-5 overflow-y-auto px-4 py-1">
        <ItemTypeSelector value={type} onChange={setType} error={fieldErrors.type} />

        <ItemFormField label="Title" error={fieldErrors.title}>
          {(props) => (
            <Input
              {...props}
              required
              autoFocus
              value={values.title}
              onChange={(event) => setValue("title", event.target.value)}
            />
          )}
        </ItemFormField>

        {hasUrlField(type) && (
          <ItemFormField label="URL" error={fieldErrors.url}>
            {(props) => (
              <Input
                {...props}
                required
                type="url"
                placeholder="https://"
                value={values.url}
                onChange={(event) => setValue("url", event.target.value)}
              />
            )}
          </ItemFormField>
        )}

        <ItemFormField label="Description" error={fieldErrors.description}>
          {(props) => (
            <Textarea
              {...props}
              rows={2}
              value={values.description}
              onChange={(event) => setValue("description", event.target.value)}
            />
          )}
        </ItemFormField>

        {hasContentField(type) && (
          <ItemFormField label="Content" error={fieldErrors.content}>
            {(props) => isCodeItemType(type) ? (
              <CodeEditor
                value={values.content}
                language={values.language}
                onChange={(value) => setValue("content", value)}
                ariaLabel="Content"
                invalid={props["aria-invalid"]}
              />
            ) : (
              <MarkdownEditor
                id={props.id}
                aria-describedby={props["aria-describedby"]}
                value={values.content}
                onChange={(value) => setValue("content", value)}
                ariaLabel="Content"
                invalid={props["aria-invalid"]}
              />
            )}
          </ItemFormField>
        )}

        {hasLanguageField(type) && (
          <ItemFormField label="Language" error={fieldErrors.language}>
            {(props) => (
              <Input
                {...props}
                placeholder="e.g. typescript"
                value={values.language}
                onChange={(event) => setValue("language", event.target.value)}
              />
            )}
          </ItemFormField>
        )}

        <ItemFormField label="Tags" hint="Separate tags with commas" error={fieldErrors.tags}>
          {(props) => (
            <Input
              {...props}
              placeholder="react, hooks"
              value={values.tags}
              onChange={(event) => setValue("tags", event.target.value)}
            />
          )}
        </ItemFormField>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending || !canSubmit(type, values)}>
          {isPending ? "Creating..." : "Create item"}
        </Button>
      </DialogFooter>
    </form>
  );
}

interface NewItemDialogProps {
  // Type selected when the dialog opens; the user can still switch it
  defaultType?: CreatableItemType;
  label?: string;
}

export default function NewItemDialog({
  defaultType = "snippet",
  label = "New Item",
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
      <DialogTrigger render={<Button size="lg" aria-label={label} />}>
        <Plus />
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
          onCreated={() => setOpen(false)}
          onCancel={() => setOpen(false)}
          onPendingChange={setIsPending}
        />
      </DialogContent>
    </Dialog>
  );
}
