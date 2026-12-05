"use client";

import { useCallback, useState, type ChangeEvent, type DragEvent } from "react";
import { File as FileIcon, Upload, X } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { formatFileSize } from "@/lib/format";
import {
  getAllowedExtensions,
  getMaxUploadSize,
  getUploadAccept,
  type UploadItemType,
} from "@/lib/uploads";

interface FileUploadProps {
  type: UploadItemType;
  file: File | null;
  onFileChange: (file: File | null) => void;
  // Upload progress from 0 to 100 while uploading, otherwise null
  progress: number | null;
  disabled?: boolean;
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

function ImagePreview({ file }: { file: File }) {
  // Creates the preview URL when the <img> mounts and frees it when it unmounts (safe in Strict Mode)
  const attachPreview = useCallback(
    (img: HTMLImageElement | null) => {
      if (!img) return;
      const url = URL.createObjectURL(file);
      img.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [file],
  );

  return (
    // eslint-disable-next-line @next/next/no-img-element -- local blob preview, nothing to optimize
    <img
      ref={attachPreview}
      alt={`Preview of ${file.name}`}
      className="max-h-48 w-full rounded-md bg-muted/40 object-contain"
    />
  );
}

interface SelectedFileProps {
  type: UploadItemType;
  file: File;
  progress: number | null;
  disabled?: boolean;
  onRemove: () => void;
}

function SelectedFile({ type, file, progress, disabled, onRemove }: SelectedFileProps) {
  return (
    <div className="space-y-3 rounded-lg border p-3">
      {type === "image" && file.type.startsWith("image/") && <ImagePreview file={file} />}
      <div className="flex items-center gap-3">
        <FileIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm">{file.name}</p>
          <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onRemove}
          disabled={disabled}
          aria-label={`Remove ${file.name}`}
        >
          <X />
        </Button>
      </div>
      {progress !== null && (
        <div className="space-y-1">
          <progress
            value={progress}
            max={100}
            aria-label="Upload progress"
            className="block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-muted [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary [&::-webkit-progress-value]:transition-[width] [&::-webkit-progress-value]:duration-150"
          />
          <p className="text-xs text-muted-foreground">Uploading... {progress}%</p>
        </div>
      )}
    </div>
  );
}

export default function FileUpload({
  type,
  file,
  onFileChange,
  progress,
  disabled,
  ...inputProps
}: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const extensions = getAllowedExtensions(type).map((ext) => `.${ext}`).join(", ");
  const maxSize = formatFileSize(getMaxUploadSize(type));

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (selected) onFileChange(selected);
    // Clear it so picking the same file again still fires a change
    event.target.value = "";
  }

  function handleDragOver(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    if (!disabled) setIsDragging(true);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    const dropped = event.dataTransfer.files[0];
    if (dropped && !disabled) onFileChange(dropped);
  }

  if (file) {
    return (
      <SelectedFile
        type={type}
        file={file}
        progress={progress}
        disabled={disabled}
        onRemove={() => onFileChange(null)}
      />
    );
  }

  return (
    <label
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={cn(
        "flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-8 text-center transition-colors duration-150 has-focus-visible:ring-2 has-focus-visible:ring-ring/50",
        isDragging ? "border-foreground/50 bg-muted/60" : "hover:bg-muted/40",
        inputProps["aria-invalid"] && "border-destructive",
        disabled && "pointer-events-none opacity-50",
      )}
    >
      <input
        {...inputProps}
        type="file"
        accept={getUploadAccept(type)}
        onChange={handleInputChange}
        disabled={disabled}
        className="sr-only"
      />
      <Upload className="size-5 text-muted-foreground" aria-hidden />
      <span className="text-sm">
        Drag and drop {type === "image" ? "an image" : "a file"}, or{" "}
        <span className="text-link underline-offset-4">browse</span>
      </span>
      <span className="text-xs text-muted-foreground">
        {extensions} · up to {maxSize}
      </span>
    </label>
  );
}
