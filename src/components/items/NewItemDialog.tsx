"use client";

import { useState, useTransition, type SubmitEvent } from "react";
import Link from "next/link";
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
import ItemDescriptionField from "@/components/items/ItemDescriptionField";
import ItemFormField from "@/components/items/ItemFormField";
import ItemTagsField from "@/components/items/ItemTagsField";
import ItemTypeSelector from "@/components/items/ItemTypeSelector";
import FileUpload from "@/components/items/FileUpload";
import FolderSelect from "@/components/folders/FolderSelect";
import CollectionSelect from "@/components/collections/CollectionSelect";
import LanguageSelect from "@/components/items/LanguageSelect";
import CodeEditor from "@/components/shared/CodeEditor";
import MarkdownEditor from "@/components/shared/MarkdownEditor";
import { UPGRADE_PATH } from "@/lib/constants/billing";
import {
  hasContentField,
  hasLanguageField,
  hasUrlField,
  isCodeItemType,
  type CreatableItemType,
} from "@/lib/constants/item-types";
import { useFolderOptions } from "@/hooks/use-folder-options";
import { useCollectionOptions } from "@/hooks/use-collection-options";
import { useUpgradeToast } from "@/hooks/use-upgrade-toast";
import { UploadError, uploadFile } from "@/lib/upload-file";
import { isUploadItemType, resolveUploadContentType, validateUpload } from "@/lib/uploads";
import { parseTagsInput, type CreateItemInput } from "@/lib/validations/items";
import type { FolderOption } from "@/types/folders";
import type { CreateItemResult } from "@/types/items";

type FieldErrors = NonNullable<CreateItemResult["fieldErrors"]>;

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

const EMPTY_VALUES: FormValues = {
  title: "",
  description: "",
  content: "",
  url: "",
  language: "",
  tags: "",
  folderId: "",
  collectionIds: [],
};

interface UploadedFile {
  key: string;
  name: string;
}

// Only the fields the selected type shows are sent, so switching types doesn't save hidden values
function toPayload(
  type: CreatableItemType,
  values: FormValues,
  uploaded: UploadedFile | null,
): CreateItemInput {
  return {
    type,
    title: values.title,
    description: values.description,
    content: hasContentField(type) ? values.content : undefined,
    language: hasLanguageField(type) ? values.language : undefined,
    url: hasUrlField(type) ? values.url : undefined,
    fileKey: uploaded?.key,
    fileName: uploaded?.name,
    folderId: isUploadItemType(type) ? values.folderId : undefined,
    collectionIds: values.collectionIds,
    tags: parseTagsInput(values.tags),
  };
}

// Same checks the server runs, so a wrong file is caught before uploading it
function getFileError(type: CreatableItemType, file: File | null): string | null {
  if (!file || !isUploadItemType(type)) return null;
  const contentType = resolveUploadContentType(type, file.name, file.type) ?? file.type;
  return validateUpload(type, { fileName: file.name, contentType, size: file.size });
}

function canSubmit(type: CreatableItemType, values: FormValues, file: File | null): boolean {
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

function NewItemForm({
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
  const [values, setValues] = useState({ ...EMPTY_VALUES, folderId: defaultFolder?.id ?? "" });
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
  const collectionOptions = useCollectionOptions();
  const fileError = fieldErrors.file ?? getFileError(type, file) ?? undefined;

  function setValue(field: Exclude<keyof FormValues, "collectionIds">, value: string) {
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
        const result = await createItem(toPayload(type, values, uploaded));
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
                current={defaultFolder}
                disabled={isPending}
              />
            )}
          </ItemFormField>
        )}

        <ItemDescriptionField
          value={values.description}
          onChange={(description) => setValue("description", description)}
          source={{
            type: type,
            title: values.title,
            content: hasContentField(type) ? values.content : undefined,
            language: hasLanguageField(type) ? values.language : undefined,
            url: hasUrlField(type) ? values.url : undefined,
            fileName: uploadType ? file?.name : undefined,
            tags: parseTagsInput(values.tags),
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

        <ItemTagsField
          value={values.tags}
          onChange={(tags) => setValue("tags", tags)}
          title={values.title}
          content={hasContentField(type) ? values.content : ""}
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
              disabled={isPending}
            />
          )}
        </ItemFormField>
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

interface NewItemDialogProps {
  // Type selected when the dialog opens; the user can still switch it
  defaultType?: CreatableItemType;
  // Types to offer; defaults to every creatable type
  types?: readonly CreatableItemType[];
  // Folder selected when the dialog opens (files and images only)
  defaultFolder?: FolderOption;
  label?: string;
  // Shown instead of the label on small screens; without it only the + icon shows there
  shortLabel?: string;
  // Types shown with a lock that can't be picked; decided on the server (see NewItemButton)
  lockedTypes?: readonly CreatableItemType[];
  // Trigger can't be clicked, e.g. while the server is still checking the plan
  disabled?: boolean;
}

const NO_LOCKED_TYPES: readonly CreatableItemType[] = [];

export default function NewItemDialog({
  defaultType = "snippet",
  types,
  defaultFolder,
  label = "New Item",
  shortLabel,
  lockedTypes = NO_LOCKED_TYPES,
  disabled = false,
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
      <DialogTrigger render={<Button size="lg" aria-label={label} disabled={disabled} />}>
        <Plus />
        {shortLabel && <span className="md:hidden">{shortLabel}</span>}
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
          types={types}
          lockedTypes={lockedTypes}
          defaultFolder={defaultFolder}
          onCreated={() => setOpen(false)}
          onCancel={() => setOpen(false)}
          onPendingChange={setIsPending}
        />
      </DialogContent>
    </Dialog>
  );
}
