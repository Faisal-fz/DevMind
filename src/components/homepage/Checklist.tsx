import { cn } from "cn";
import { Check, X } from "lucide-react";

export interface ChecklistItem {
  title: string;
  description?: string;
  // False shows a red cross for something that isn't included
  included?: boolean;
}

interface ChecklistProps {
  items: readonly ChecklistItem[];
  className?: string;
}

export default function Checklist({ items, className }: ChecklistProps) {
  return (
    <ul className={cn("space-y-3", className)}>
      {items.map(({ title, description, included = true }) => (
        <li key={title} className="flex gap-3">
          {included ? (
            <Check className="mt-1 size-4 shrink-0 text-link" />
          ) : (
            <X className="mt-1 size-4 shrink-0 text-destructive" />
          )}
          <div>
            <p className={cn(description && "font-medium", !included && "text-muted-foreground")}>
              {!included && <span className="sr-only">Not included: </span>}
              {title}
            </p>
            {description && <p className="text-[0.9375rem] text-muted-foreground">{description}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
