"use client";

import { useState, useTransition, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { updateItem } from "@/actions/items";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ItemDescriptionField from "@/components/items/ItemDescriptionField";
import ItemFormField from "@/components/items/ItemFormField";
import ItemTagsField from "@/components/items/ItemTagsField";
import { ItemDrawerMeta } from "@/components/items/ItemDrawerDetails";
import FolderSelect from "@/components/folders/FolderSelect";
import CollectionSelect from "@/components/collections/CollectionSelect";
import LanguageSelect from "@/components/items/LanguageSelect";
import CodeEditor from "@/components/shared/CodeEditor";
import MarkdownEditor from "@/components/shared/MarkdownEditor";
import {
  hasContentField,
  hasLanguageField,
  hasUrlField,
  isCodeItemType,
} from "@/lib/constants/item-types";
import { isFolderItemType } from "@/lib/constants/folders";
import { useFolderOptions } from "@/hooks/use-folder-options";
import { useCollectionOptions } from "@/hooks/use-collection-options";
import { parseTagsInput, type UpdateItemInput } from "@/lib/validations/items";
import type { ItemDetailData, UpdateItemResult } from "@/types/items";

const SAVE_ERROR = "Couldn't save this item. Please try again.";

type FieldErrors = NonNullable<UpdateItemResult["fieldErrors"]>;

interface ItemDrawerEditFormProps {
  item: ItemDetailData;
  // Unsaved content to start with instead of the item's own
  initialContent?: string;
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
  // "" for no folder
  folderId: string;
  collectionIds: string[];
}

function toFormValues(item: ItemDetailData): FormValues {
  return {
    title: item.title,
    description: item.description ?? "",
    content: item.content ?? "",
    url: item.url ?? "",
    language: item.language ?? "",
    tags: item.tags.join(", "),
    folderId: item.folder?.id ?? "",
    collectionIds: item.collections.map((collection) => collection.id),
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
    folderId: isFolderItemType(typeName) ? values.folderId : undefined,
    collectionIds: values.collectionIds,
    tags: parseTagsInput(values.tags),
  };
}

export default function ItemDrawerEditForm({
  item,
  initialContent,
  onCancel,
  onSaved,
}: ItemDrawerEditFormProps) {
  const router = useRouter();
  const [values, setValues] = useState(() => {
    const saved = toFormValues(item);
    return { ...saved, content: initialContent ?? saved.content };
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();
  // Saving waits for a running request, so the item isn't saved without the new description
  const [isGenerating, setIsGenerating] = useState(false);
  const canHaveFolder = isFolderItemType(item.typeName);
  const folderOptions = useFolderOptions(canHaveFolder);
  const collectionOptions = useCollectionOptions();

  function setValue(field: Exclude<keyof FormValues, "collectionIds">, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      try {
        const result = await updateItem(item.id, toPayload(item.typeName, values));
        if (!result.success || !result.data) {
          setFieldErrors(result.fieldErrors ?? {});
          toast.error(result.error ?? SAVE_ERROR);
          return;
        }
        toast.success("Item updated");
        onSaved(result.data);
        router.refresh();
      } catch {
        toast.error(SAVE_ERROR);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col" noValidate>
      <div className="flex items-center justify-end gap-1 border-y px-4 py-3">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={isPending}>
          <X />
          Cancel
        </Button>
        <Button type="submit" disabled={isPending || isGenerating || values.title.trim() === ""}>
          <Check />
          {isPending ? "Saving..." : "Save"}
        </Button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        <ItemFormField label="Title" error={fieldErrors.title}>
          {(props) => (
            <Input
              {...props}
              required
              value={values.title}
              onChange={(event) => setValue("title", event.target.value)}
            />
          )}
        </ItemFormField>

        <ItemDescriptionField
          value={values.description}
          onChange={(description) => setValue("description", description)}
          source={{
            type: item.typeName,
            title: values.title,
            content: hasContentField(item.typeName) ? values.content : undefined,
            language: hasLanguageField(item.typeName) ? values.language : undefined,
            url: hasUrlField(item.typeName) ? values.url : undefined,
            fileName: item.fileName ?? undefined,
            tags: parseTagsInput(values.tags),
          }}
          rows={3}
          error={fieldErrors.description}
          disabled={isPending}
          isGenerating={isGenerating}
          onGeneratingChange={setIsGenerating}
        />

        {hasLanguageField(item.typeName) && (
          <ItemFormField label="Language" error={fieldErrors.language}>
            {(props) => (
              <LanguageSelect
                {...props}
                value={values.language}
                onChange={(language) => setValue("language", language)}
                current={item.language}
                disabled={isPending}
              />
            )}
          </ItemFormField>
        )}

        {hasContentField(item.typeName) && (
          <ItemFormField label="Content" error={fieldErrors.content}>
            {(props) => isCodeItemType(item.typeName) ? (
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

        {hasUrlField(item.typeName) && (
          <ItemFormField label="URL" error={fieldErrors.url}>
            {(props) => (
              <Input
                {...props}
                type="url"
                placeholder="https://"
                value={values.url}
                onChange={(event) => setValue("url", event.target.value)}
              />
            )}
          </ItemFormField>
        )}

        {canHaveFolder && (
          <ItemFormField
            label="Folder"
            error={fieldErrors.folderId}
            hint={folderOptions.error ?? undefined}
          >
            {(props) => (
              <FolderSelect
                {...props}
                value={values.folderId}
                onChange={(folderId) => setValue("folderId", folderId)}
                folders={folderOptions.folders}
                current={item.folder}
                disabled={isPending}
              />
            )}
          </ItemFormField>
        )}

        <ItemTagsField
          value={values.tags}
          onChange={(tags) => setValue("tags", tags)}
          title={values.title}
          content={hasContentField(item.typeName) ? values.content : ""}
          error={fieldErrors.tags}
          disabled={isPending}
        />

        <ItemFormField
          label="Collections"
          error={fieldErrors.collectionIds}
          hint={collectionOptions.error ?? undefined}
        >
          {(props) => (
            <CollectionSelect
              {...props}
              value={values.collectionIds}
              onChange={(collectionIds) =>
                setValues((current) => ({ ...current, collectionIds }))
              }
              collections={collectionOptions.collections}
              current={item.collections}
              disabled={isPending}
            />
          )}
        </ItemFormField>

        <div className="space-y-6 border-t pt-6">
          <ItemDrawerMeta item={item} />
        </div>
      </div>
    </form>
  );
}
