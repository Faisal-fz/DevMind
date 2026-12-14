"use client";

import { useId } from "react";
import { Lock } from "lucide-react";
import { cn } from "cn";
import {
  CREATABLE_ITEM_TYPES,
  ITEM_TYPE_BG_COLORS,
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
  type CreatableItemType,
} from "@/lib/constants/item-types";

interface ItemTypeSelectorProps {
  value: CreatableItemType;
  onChange: (type: CreatableItemType) => void;
  error?: string;
  // Types to offer, in order; defaults to every creatable type
  types?: readonly CreatableItemType[];
  // Shown but not selectable, with a lock and a "Pro" label (Pro-only types for free users)
  lockedTypes?: readonly CreatableItemType[];
}

export default function ItemTypeSelector({
  value,
  onChange,
  error,
  types = CREATABLE_ITEM_TYPES,
  lockedTypes = [],
}: ItemTypeSelectorProps) {
  const isAllTypes = types.length === CREATABLE_ITEM_TYPES.length;
  // Unique name and ids: Next keeps previously visited routes mounted (hidden)
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <fieldset aria-describedby={error ? errorId : undefined} className="space-y-1.5">
      <legend className="mb-1.5 text-sm leading-none font-medium">Type</legend>
      <div className={cn("grid gap-2", isAllTypes ? "grid-cols-4 sm:grid-cols-7" : "grid-cols-2")}>
        {types.map((type) => {
          const Icon = ITEM_TYPE_ICONS[type];
          const locked = lockedTypes.includes(type);
          const checked = !locked && type === value;
          return (
            <label
              key={type}
              title={locked ? "Upgrade to Pro to upload files and images" : undefined}
              className={cn(
                "relative flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-xs capitalize transition-colors duration-150 has-focus-visible:ring-2 has-focus-visible:ring-ring/50",
                locked
                  ? "cursor-not-allowed border-dashed text-muted-foreground/70"
                  : "cursor-pointer",
                checked && cn("border-foreground/30 text-foreground", ITEM_TYPE_BG_COLORS[type]),
                !checked && !locked && "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              )}
            >
              <input
                type="radio"
                name={`${id}-type`}
                value={type}
                checked={checked}
                disabled={locked}
                onChange={() => onChange(type)}
                className="sr-only"
              />
              {locked && (
                <span
                  aria-hidden
                  className="absolute -top-2 right-1 rounded-sm border bg-background px-1 text-[10px] leading-3.5 font-medium normal-case text-muted-foreground"
                >
                  Pro
                </span>
              )}
              <Icon
                className={cn("size-4", locked ? "opacity-50" : ITEM_TYPE_TEXT_COLORS[type])}
                aria-hidden
              />
              <span className="flex items-center gap-1">
                {locked && <Lock className="size-3" aria-hidden />}
                {type}
              </span>
              {locked && <span className="sr-only">(Pro only)</span>}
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
