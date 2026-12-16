"use client";

import { useState, useTransition, type SubmitEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createItem } from "@/actions/items";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import FileUpload from "@/components/items/FileUpload";
import ItemCollectionsField from "@/components/items/ItemCollectionsField";
import ItemContentField from "@/components/items/ItemContentField";
import ItemDescriptionField from "@/components/items/ItemDescriptionField";
import ItemFolderField from "@/components/items/ItemFolderField";
import ItemFormField from "@/components/items/ItemFormField";
import ItemTagsField from "@/components/items/ItemTagsField";
import ItemTypeSelector from "@/components/items/ItemTypeSelector";
import ItemUrlField from "@/components/items/ItemUrlField";
import LanguageSelect from "@/components/items/LanguageSelect";
import { UPGRADE_PATH } from "@/lib/constants/billing";
import {
  hasContentField,
  hasLanguageField,
  hasUrlField,
  type CreatableItemType,
} from "@/lib/constants/item-types";
import { useFolderOptions } from "@/hooks/use-folder-options";
import { useUpgradeToast } from "@/hooks/use-upgrade-toast";
import {
  EMPTY_ITEM_FORM_VALUES,
  getItemFormPayload,
  getVisibleItemFields,
  type ItemFormValues,
} from "@/lib/item-form";
import { UploadError, uploadFile } from "@/lib/upload-file";
import { isUploadItemType, resolveUploadContentType, validateUpload } from "@/lib/uploads";
import type { FolderOption } from "@/types/folders";
import type { CreateItemResult } from "@/types/items";

type FieldErrors = NonNullable<CreateItemResult["fieldErrors"]>;

interface UploadedFile {
  key: string;
  name: string;
}

// Same checks the server runs, so a wrong file is caught before uploading it
function getFileError(type: CreatableItemType, file: File | null): string | null {
  if (!file || !isUploadItemType(type)) return null;
  const contentType = resolveUploadContentType(type, file.name, file.type) ?? file.type;
  return validateUpload(type, { fileName: file.name, contentType, size: file.size });
}

function canSubmit(type: CreatableItemType, values: ItemFormValues, file: File | null): boolean {
  if (values.title.trim() === "") return false;
  if (isUploadItemType(type)) return file !== null && getFileError(type, file) === null;
  return !hasUrlField(type) || values.url.trim() !== "";
}

function getSubmitLabel(isPending: boolean, progress: number | null): string {
  if (!isPending) return "Create item";
  return progress === null ? "Creating..." : "Uploading...";
}

interface NewItemFormProps {
  defaultType: CreatableItemType;
  types?: readonly CreatableItemType[];
  lockedTypes: readonly CreatableItemType[];
  defaultFolder?: FolderOption;
  onCreated: () => void;
  onCancel: () => void;
  onPendingChange: (pending: boolean) => void;
}

// The fields for the chosen type, plus uploading and saving
export default function NewItemForm({
  defaultType,
  types,
  lockedTypes,
  defaultFolder,
  onCreated,
  onCancel,
  onPendingChange,
}: NewItemFormProps) {
  const router = useRouter();
  const showUpgradeToast = useUpgradeToast();
  const [type, setType] = useState<CreatableItemType>(defaultType);
  // Locked types can't be picked, so this is only true when the dialog opened on one (e.g. "New Image"
  // for a free user); the form then shows an upgrade notice until another type is chosen
  const isTypeLocked = lockedTypes.includes(type);
  const [values, setValues] = useState({ ...EMPTY_ITEM_FORM_VALUES, folderId: defaultFolder?.id ?? "" });
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();
  // Saving waits for a running request, so the item isn't saved without the new description
  const [isGenerating, setIsGenerating] = useState(false);
  // A locked type can't be created, so don't offer a file picker for it
  const uploadType = isUploadItemType(type) && !isTypeLocked ? type : null;
  // Only files and images go in folders, so load them once one of those is chosen
  const folderOptions = useFolderOptions(uploadType !== null);
  const fileError = fieldErrors.file ?? getFileError(type, file) ?? undefined;

  function setValue<Field extends keyof ItemFormValues>(field: Field, value: ItemFormValues[Field]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function handleFileChange(nextFile: File | null) {
    setFile(nextFile);
    setFieldErrors((current) => ({ ...current, file: undefined }));
  }

  // The file goes to R2 first; createItem then checks the stored object and saves the item
  async function uploadSelectedFile(): Promise<UploadedFile | null> {
    if (!uploadType || !file) return null;
    const key = await uploadFile(uploadType, file, setProgress);
    return { key, name: file.name };
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onPendingChange(true);
    startTransition(async () => {
      try {
        const uploaded = await uploadSelectedFile();
        const result = await createItem({
          ...getItemFormPayload(type, values),
          type,
          fileKey: uploaded?.key,
          fileName: uploaded?.name,
        });
        if (!result.success) {
          setFieldErrors(result.fieldErrors ?? {});
          if (result.upgradeRequired && result.error) showUpgradeToast(result.error);
          else toast.error(result.error ?? "Couldn't create this item.");
          return;
        }
        toast.success("Item created");
        onCreated();
        router.refresh();
      } catch (error) {
        if (error instanceof UploadError && error.upgradeRequired) {
          showUpgradeToast(error.message);
          return;
        }
        const message = error instanceof UploadError ? error.message : null;
        if (message) setFieldErrors((current) => ({ ...current, file: message }));
        toast.error(message ?? "Couldn't create this item. Please try again.");
      } finally {
        setProgress(null);
        // Always release the close lock, even if the request itself failed
        onPendingChange(false);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-col gap-4" noValidate>
      <div className="-mx-4 min-h-0 space-y-5 overflow-y-auto px-4 py-1">
        <ItemTypeSelector
          value={type}
          onChange={setType}
          error={fieldErrors.type}
          types={types}
          lockedTypes={lockedTypes}
        />

        {isTypeLocked && (
          <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
            File and image uploads are a Pro feature.{" "}
            <Link href={UPGRADE_PATH} className="font-medium text-foreground underline underline-offset-4">
              Upgrade to Pro
            </Link>
          </p>
        )}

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
          <ItemUrlField
            required
            value={values.url}
            onChange={(url) => setValue("url", url)}
            error={fieldErrors.url}
          />
        )}

        {uploadType && (
          <ItemFormField label={uploadType === "image" ? "Image" : "File"} error={fileError}>
            {(props) => (
              <FileUpload
                {...props}
                type={uploadType}
                file={file}
                onFileChange={handleFileChange}
                progress={progress}
                disabled={isPending}
              />
            )}
          </ItemFormField>
        )}

        {uploadType && (
          <ItemFolderField
            value={values.folderId}
            onChange={(folderId) => setValue("folderId", folderId)}
            options={folderOptions}
            current={defaultFolder}
            error={fieldErrors.folderId}
            disabled={isPending}
          />
        )}

        <ItemDescriptionField
          value={values.description}
          onChange={(description) => setValue("description", description)}
          source={{
            ...getVisibleItemFields(type, values),
            type,
            fileName: uploadType ? file?.name : undefined,
          }}
          rows={2}
          error={fieldErrors.description}
          disabled={isPending}
          isGenerating={isGenerating}
          onGeneratingChange={setIsGenerating}
        />

        {hasLanguageField(type) && (
          <ItemFormField label="Language" error={fieldErrors.language}>
            {(props) => (
              <LanguageSelect
                {...props}
                value={values.language}
                onChange={(language) => setValue("language", language)}
                disabled={isPending}
              />
            )}
          </ItemFormField>
        )}

        {hasContentField(type) && (
          <ItemContentField
            typeName={type}
            value={values.content}
            onChange={(content) => setValue("content", content)}
            language={values.language}
            error={fieldErrors.content}
          />
        )}

        <ItemTagsField
          value={values.tags}
          onChange={(tags) => setValue("tags", tags)}
          title={values.title}
          content={hasContentField(type) ? values.content : ""}
          error={fieldErrors.tags}
          disabled={isPending}
        />

        <ItemCollectionsField
          value={values.collectionIds}
          onChange={(collectionIds) => setValue("collectionIds", collectionIds)}
          error={fieldErrors.collectionIds}
          disabled={isPending}
        />
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isPending || isGenerating || isTypeLocked || !canSubmit(type, values, file)}
        >
          {getSubmitLabel(isPending, progress)}
        </Button>
      </DialogFooter>
    </form>
  );
}
