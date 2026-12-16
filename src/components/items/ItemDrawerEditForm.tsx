"use client";

import { useState, useTransition, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { updateItem } from "@/actions/items";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ItemCollectionsField from "@/components/items/ItemCollectionsField";
import ItemContentField from "@/components/items/ItemContentField";
import ItemDescriptionField from "@/components/items/ItemDescriptionField";
import { ItemDrawerMeta } from "@/components/items/ItemDrawerDetails";
import ItemFolderField from "@/components/items/ItemFolderField";
import ItemFormField from "@/components/items/ItemFormField";
import ItemTagsField from "@/components/items/ItemTagsField";
import ItemUrlField from "@/components/items/ItemUrlField";
import LanguageSelect from "@/components/items/LanguageSelect";
import { hasContentField, hasLanguageField, hasUrlField } from "@/lib/constants/item-types";
import { isFolderItemType } from "@/lib/constants/folders";
import { useFolderOptions } from "@/hooks/use-folder-options";
import { getItemFormPayload, getVisibleItemFields, type ItemFormValues } from "@/lib/item-form";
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

function toFormValues(item: ItemDetailData): ItemFormValues {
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

  function setValue<Field extends keyof ItemFormValues>(field: Field, value: ItemFormValues[Field]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      try {
        const result = await updateItem(item.id, getItemFormPayload(item.typeName, values));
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
            ...getVisibleItemFields(item.typeName, values),
            type: item.typeName,
            fileName: item.fileName ?? undefined,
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
          <ItemContentField
            typeName={item.typeName}
            value={values.content}
            onChange={(content) => setValue("content", content)}
            language={values.language}
            error={fieldErrors.content}
          />
        )}

        {hasUrlField(item.typeName) && (
          <ItemUrlField
            value={values.url}
            onChange={(url) => setValue("url", url)}
            error={fieldErrors.url}
          />
        )}

        {canHaveFolder && (
          <ItemFolderField
            value={values.folderId}
            onChange={(folderId) => setValue("folderId", folderId)}
            options={folderOptions}
            current={item.folder}
            error={fieldErrors.folderId}
            disabled={isPending}
          />
        )}

        <ItemTagsField
          value={values.tags}
          onChange={(tags) => setValue("tags", tags)}
          title={values.title}
          content={hasContentField(item.typeName) ? values.content : ""}
          error={fieldErrors.tags}
          disabled={isPending}
        />

        <ItemCollectionsField
          value={values.collectionIds}
          onChange={(collectionIds) => setValue("collectionIds", collectionIds)}
          current={item.collections}
          error={fieldErrors.collectionIds}
          disabled={isPending}
        />

        <div className="space-y-6 border-t pt-6">
          <ItemDrawerMeta item={item} />
        </div>
      </div>
    </form>
  );
}
