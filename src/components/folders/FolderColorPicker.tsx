"use client";

import { useId } from "react";
import { Check } from "lucide-react";
import { cn } from "cn";
import { FOLDER_COLORS, FOLDER_COLOR_CLASSES, type FolderColor } from "@/lib/constants/folders";

interface FolderColorPickerProps {
  value: FolderColor;
  onChange: (color: FolderColor) => void;
  error?: string;
}

export default function FolderColorPicker({ value, onChange, error }: FolderColorPickerProps) {
  // Unique name and ids: Next keeps previously visited routes mounted (hidden)
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <fieldset aria-describedby={error ? errorId : undefined} className="space-y-1.5">
      <legend className="mb-1.5 text-sm leading-none font-medium">Color</legend>
      <div className="flex flex-wrap gap-2">
        {FOLDER_COLORS.map((color) => {
          const checked = color === value;
          return (
            <label
              key={color}
              title={color}
              className={cn(
                "flex size-8 cursor-pointer items-center justify-center rounded-full transition-shadow duration-150 has-focus-visible:ring-2 has-focus-visible:ring-ring/50",
                FOLDER_COLOR_CLASSES[color].swatch,
                checked && "ring-2 ring-foreground/70 ring-offset-2 ring-offset-background",
              )}
            >
              <input
                type="radio"
                name={`${id}-color`}
                value={color}
                checked={checked}
                onChange={() => onChange(color)}
                className="sr-only"
                aria-label={color}
              />
              {checked && <Check className="size-4 text-black/70" aria-hidden />}
            </label>
          );
        })}
      </div>
      {error && (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
