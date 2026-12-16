import ItemCard from "@/components/dashboard/ItemCard";
import type { ItemSummary } from "@/lib/db/items";

export const ITEM_GRID_CLASS = "grid grid-cols-1 gap-3 md:grid-cols-2";

interface ItemGridProps {
  items: ItemSummary[];
}

export default function ItemGrid({ items }: ItemGridProps) {
  return (
    <div className={ITEM_GRID_CLASS}>
      {items.map((item) => (
        <ItemCard key={item.id} item={item} />
      ))}
    </div>
  );
}
