import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface ItemDetailSectionProps {
  title: string;
  icon?: LucideIcon;
  children: ReactNode;
}

// A titled block in the item drawer
export default function ItemDetailSection({ title, icon: Icon, children }: ItemDetailSectionProps) {
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-2 text-sm text-muted-foreground">
        {Icon && <Icon className="size-4" />}
        {title}
      </h3>
      {children}
    </section>
  );
}
