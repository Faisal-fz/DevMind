import { Calendar, FolderOpen } from "lucide-react";
import ItemDetailSection from "@/components/items/ItemDetailSection";
import { Badge } from "@/components/ui/badge";
import { formatLongDate } from "@/lib/format";
import type { ItemDetailData } from "@/types/items";

interface ItemDrawerMetaProps {
  item: ItemDetailData;
}

// Collections and dates: display only in both view and edit mode
export default function ItemDrawerMeta({ item }: ItemDrawerMetaProps) {
  return (
    <>
      {item.collections.length > 0 && (
        <ItemDetailSection title="Collections" icon={FolderOpen}>
          <div className="flex flex-wrap gap-1.5">
            {item.collections.map((collection) => (
              <Badge key={collection.id} variant="outline">
                {collection.name}
              </Badge>
            ))}
          </div>
        </ItemDetailSection>
      )}

      <ItemDetailSection title="Details" icon={Calendar}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-muted-foreground">Created</dt>
          <dd className="text-right">{formatLongDate(item.createdAt)}</dd>
          <dt className="text-muted-foreground">Updated</dt>
          <dd className="text-right">{formatLongDate(item.updatedAt)}</dd>
        </dl>
      </ItemDetailSection>
    </>
  );
}
