"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CollectionOption } from "@/types/collections";

interface CollectionSelectProps {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
  // Selected collection ids
  value: string[];
  onChange: (collectionIds: string[]) => void;
  // null while the collections are loading
  collections: CollectionOption[] | null;
  // The item's current collections, listed even if loading the collections failed
  current?: CollectionOption[];
  disabled?: boolean;
}

// Keeps the current collections in the list so a selected one never disappears
function withCurrent(collections: CollectionOption[], current: CollectionOption[]): CollectionOption[] {
  const missing = current.filter((option) => !collections.some(({ id }) => id === option.id));
  return [...missing, ...collections];
}

function toggle(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id];
}

// Checkbox list of the user's collections; scrolls once there are more than a few
export default function CollectionSelect({
  id,
  value,
  onChange,
  collections,
  current = [],
  disabled,
  ...props
}: CollectionSelectProps) {
  const options = withCurrent(collections ?? [], current);
  const isLoading = collections === null && options.length === 0;

  if (isLoading || options.length === 0) {
    return (
      <p
        id={id}
        aria-busy={isLoading || undefined}
        className="rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground"
      >
        {isLoading ? "Loading collections..." : "No collections yet."}
      </p>
    );
  }

  return (
    <div
      {...props}
      id={id}
      role="group"
      aria-label="Collections"
      className="max-h-40 overflow-y-auto rounded-lg border border-input p-1 aria-invalid:border-destructive dark:bg-input/30"
    >
      {options.map((option) => {
        const checked = value.includes(option.id);
        return (
          <label
            key={option.id}
            className={cn(
              "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              disabled && "cursor-not-allowed opacity-50",
            )}
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={checked}
              disabled={disabled}
              onChange={() => onChange(toggle(value, option.id))}
            />
            <span
              className={cn(
                "flex size-4 shrink-0 items-center justify-center rounded border border-input",
                checked && "border-primary bg-primary text-primary-foreground",
              )}
              aria-hidden
            >
              {checked && <Check className="size-3" />}
            </span>
            <span className="truncate">{option.name}</span>
          </label>
        );
      })}
    </div>
  );
}
