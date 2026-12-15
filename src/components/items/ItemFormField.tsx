"use client";

import { useId, type ReactNode } from "react";
import { Label } from "@/components/ui/label";

interface ItemFormFieldControlProps {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

interface ItemFormFieldProps {
  label: string;
  hint?: string;
  error?: string;
  // Shown at the right of the label, e.g. a button
  labelAction?: ReactNode;
  children: (props: ItemFormFieldControlProps) => ReactNode;
}

export default function ItemFormField({
  label,
  hint,
  error,
  labelAction,
  children,
}: ItemFormFieldProps) {
  // Unique ids: Next keeps previously visited routes mounted (hidden), so plain ids can collide
  const id = useId();
  const messageId = `${id}-message`;
  const message = error ?? hint;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {labelAction}
      </div>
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
