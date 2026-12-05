"use client";

import { useId } from "react";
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
}

export default function ItemTypeSelector({ value, onChange, error }: ItemTypeSelectorProps) {
  // Unique name and ids: Next keeps previously visited routes mounted (hidden)
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <fieldset aria-describedby={error ? errorId : undefined} className="space-y-1.5">
      <legend className="mb-1.5 text-sm leading-none font-medium">Type</legend>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {CREATABLE_ITEM_TYPES.map((type) => {
          const Icon = ITEM_TYPE_ICONS[type];
          const checked = type === value;
          return (
            <label
              key={type}
              className={cn(
                "flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-xs capitalize transition-colors duration-150 has-focus-visible:ring-2 has-focus-visible:ring-ring/50",
                checked
                  ? cn("border-foreground/30 text-foreground", ITEM_TYPE_BG_COLORS[type])
                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              )}
            >
              <input
                type="radio"
                name={`${id}-type`}
                value={type}
                checked={checked}
                onChange={() => onChange(type)}
                className="sr-only"
              />
              <Icon className={cn("size-4", ITEM_TYPE_TEXT_COLORS[type])} aria-hidden />
              {type}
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
