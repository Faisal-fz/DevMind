import Link from "next/link";
import { File, Star } from "lucide-react";
import { cn } from "cn";
import CollectionCardMenu from "@/components/collections/CollectionCardMenu";
import type { CollectionSummary } from "@/lib/db/collections";
import {
  ITEM_TYPE_BORDER_COLORS,
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
  isItemTypeName,
} from "@/lib/constants/item-types";

interface CollectionCardProps {
  collection: CollectionSummary;
}

export default function CollectionCard({ collection }: CollectionCardProps) {
  const { id, name, description, isFavorite, itemCount, types } = collection;
  const dominantType = types[0];
  const borderClass =
    dominantType && isItemTypeName(dominantType.name)
      ? ITEM_TYPE_BORDER_COLORS[dominantType.name]
      : "border-l-border";

  return (
    // The title link's ::after covers the card, so the menu button isn't nested inside a link
    <div
      className={cn(
        "relative flex flex-col gap-3 rounded-xl border border-l-2 bg-card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg",
        borderClass,
      )}
    >
      <div>
        <div className="flex items-center gap-2">
          <h3 className="min-w-0 truncate font-medium">
            <Link
              href={`/collections/${id}`}
              className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {name}
            </Link>
          </h3>
          {isFavorite && (
            <Star className="size-3.5 shrink-0 fill-yellow-400 text-yellow-400" aria-label="Favorite" />
          )}
          <div className="ml-auto">
            <CollectionCardMenu collection={{ id, name, description, isFavorite }} />
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          {itemCount} {itemCount === 1 ? "item" : "items"}
        </p>
      </div>
      <p className="line-clamp-2 text-sm text-muted-foreground">{description}</p>
      {types.length > 0 && (
        <div className="flex items-center gap-2">
          {types.map((type) => {
            const Icon = isItemTypeName(type.name) ? ITEM_TYPE_ICONS[type.name] : File;
            const colorClass = isItemTypeName(type.name) ? ITEM_TYPE_TEXT_COLORS[type.name] : "";
            return <Icon key={type.id} className={cn("size-4", colorClass)} aria-label={type.name} />;
          })}
        </div>
      )}
    </div>
  );
}
