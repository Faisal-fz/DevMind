import { cn } from "cn";
import { Check } from "lucide-react";

interface ChecklistItem {
  title: string;
  description?: string;
}

interface ChecklistProps {
  items: readonly ChecklistItem[];
  className?: string;
}

export default function Checklist({ items, className }: ChecklistProps) {
  return (
    <ul className={cn("space-y-3", className)}>
      {items.map(({ title, description }) => (
        <li key={title} className="flex gap-3">
          <Check className="mt-1 size-4 shrink-0 text-link" />
          <div>
            <p className={cn(description && "font-medium")}>{title}</p>
            {description && <p className="text-[0.9375rem] text-muted-foreground">{description}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
