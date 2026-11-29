"use client";

import { useId, useState, useTransition, type ReactNode, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { updateItem } from "@/actions/items";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ItemDrawerMeta } from "@/components/items/ItemDrawerDetails";
import { hasContentField, hasLanguageField, hasUrlField } from "@/lib/constants/item-types";
import { parseTagsInput, type UpdateItemInput } from "@/lib/validations/items";
import type { ItemDetailData, UpdateItemResult } from "@/types/items";

type FieldErrors = NonNullable<UpdateItemResult["fieldErrors"]>;

interface ItemDrawerEditFormProps {
  item: ItemDetailData;
  onCancel: () => void;
  onSaved: (item: ItemDetailData) => void;
}

interface FormValues {
  title: string;
  description: string;
  content: string;
  url: string;
  language: string;
  tags: string;
}

function toFormValues(item: ItemDetailData): FormValues {
  return {
    title: item.title,
    description: item.description ?? "",
    content: item.content ?? "",
    url: item.url ?? "",
    language: item.language ?? "",
    tags: item.tags.join(", "),
  };
}

// Only the fields this item's type shows are sent; the server ignores the rest anyway
function toPayload(typeName: string, values: FormValues): UpdateItemInput {
  return {
    title: values.title,
    description: values.description,
    content: hasContentField(typeName) ? values.content : undefined,
    language: hasLanguageField(typeName) ? values.language : undefined,
    url: hasUrlField(typeName) ? values.url : undefined,
    tags: parseTagsInput(values.tags),
  };
}

export default function ItemDrawerEditForm({ item, onCancel, onSaved }: ItemDrawerEditFormProps) {
  const router = useRouter();
  const [values, setValues] = useState(() => toFormValues(item));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();

  function setValue(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await updateItem(item.id, toPayload(item.typeName, values));
      if (!result.success || !result.data) {
        setFieldErrors(result.fieldErrors ?? {});
        toast.error(result.error ?? "Couldn't save this item.");
        return;
      }
      toast.success("Item updated");
      onSaved(result.data);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <div className="flex items-center justify-end gap-1 border-y px-4 py-3">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isPending}>
          <X />
          Cancel
        </Button>
        <Button type="submit" disabled={isPending || values.title.trim() === ""}>
          <Check />
          {isPending ? "Saving..." : "Save"}
        </Button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <EditField label="Title" error={fieldErrors.title}>
          {(props) => (
            <Input
              {...props}
              required
              value={values.title}
              onChange={(event) => setValue("title", event.target.value)}
            />
          )}
        </EditField>

        <EditField label="Description" error={fieldErrors.description}>
          {(props) => (
            <Textarea
              {...props}
              rows={3}
              value={values.description}
              onChange={(event) => setValue("description", event.target.value)}
            />
          )}
        </EditField>

        {hasContentField(item.typeName) && (
          <EditField label="Content" error={fieldErrors.content}>
            {(props) => (
              <Textarea
                {...props}
                rows={10}
                spellCheck={false}
                className="max-h-96 font-mono text-[13px]"
                value={values.content}
                onChange={(event) => setValue("content", event.target.value)}
              />
            )}
          </EditField>
        )}

        {hasLanguageField(item.typeName) && (
          <EditField label="Language" error={fieldErrors.language}>
            {(props) => (
              <Input
                {...props}
                placeholder="e.g. typescript"
                value={values.language}
                onChange={(event) => setValue("language", event.target.value)}
              />
            )}
          </EditField>
        )}

        {hasUrlField(item.typeName) && (
          <EditField label="URL" error={fieldErrors.url}>
            {(props) => (
              <Input
                {...props}
                type="url"
                placeholder="https://"
                value={values.url}
                onChange={(event) => setValue("url", event.target.value)}
              />
            )}
          </EditField>
        )}

        <EditField label="Tags" hint="Separate tags with commas" error={fieldErrors.tags}>
          {(props) => (
            <Input
              {...props}
              placeholder="react, hooks"
              value={values.tags}
              onChange={(event) => setValue("tags", event.target.value)}
            />
          )}
        </EditField>

        <div className="space-y-6 border-t pt-6">
          <ItemDrawerMeta item={item} />
        </div>
      </div>
    </form>
  );
}

interface EditFieldControlProps {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

interface EditFieldProps {
  label: string;
  hint?: string;
  error?: string;
  children: (props: EditFieldControlProps) => ReactNode;
}

function EditField({ label, hint, error, children }: EditFieldProps) {
  // Unique ids: Next keeps previously visited routes mounted (hidden), so plain ids can collide
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": message ? messageId : undefined,
      })}
      {message && (
        <p id={messageId} className={error ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
          {message}
        </p>
      )}
    </div>
  );
}
