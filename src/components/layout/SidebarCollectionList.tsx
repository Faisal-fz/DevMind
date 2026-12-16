import { ArrowRight, Package } from "lucide-react";
import { connection } from "next/server";
import { cn } from "cn";
import SidebarLink from "@/components/layout/SidebarLink";
import FavoriteStar from "@/components/shared/FavoriteStar";
import { getSidebarCollections, type CollectionSummary } from "@/lib/db/collections";
import { ITEM_TYPE_DOT_COLORS, isItemTypeName } from "@/lib/constants/item-types";
import { getUserId } from "@/lib/session";

interface CollectionGroupProps {
  label: string;
  collections: CollectionSummary[];
  showFavorite?: boolean;
}

function TypeDot({ collection }: { collection: CollectionSummary }) {
  const dominantType = collection.types[0];
  const colorClass =
    dominantType && isItemTypeName(dominantType.name)
      ? ITEM_TYPE_DOT_COLORS[dominantType.name]
      : "bg-muted-foreground";

  return (
    <span className="flex size-4 shrink-0 items-center justify-center">
      <span
        className={cn("size-2.5 rounded-full", colorClass)}
        aria-label={dominantType ? `Mostly ${dominantType.name}s` : "Empty collection"}
      />
    </span>
  );
}

function CollectionGroup({ label, collections, showFavorite = false }: CollectionGroupProps) {
  if (collections.length === 0) return null;

  return (
    <div>
      <p className="px-2 pt-2 pb-1 text-xs font-medium tracking-wider text-muted-foreground uppercase">
        {label}
      </p>
      <ul className="space-y-0.5">
        {collections.map((collection) => (
          <li key={collection.id}>
            <SidebarLink href={`/collections/${collection.id}`}>
              {showFavorite ? (
                <Package className="size-4 shrink-0 text-muted-foreground" />
              ) : (
                <TypeDot collection={collection} />
              )}
              <span className="flex-1 truncate">{collection.name}</span>
              {showFavorite ? (
                <FavoriteStar />
              ) : (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {collection.itemCount}
                </span>
              )}
            </SidebarLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function SidebarCollectionList() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const userId = await getUserId();
  if (!userId) return null;

  const { favorites, recent } = await getSidebarCollections(userId);

  return (
    <div className="space-y-2">
      <CollectionGroup label="Favorites" collections={favorites} showFavorite />
      <CollectionGroup label="Recent" collections={recent} />
      <SidebarLink href="/collections" className="text-muted-foreground">
        <ArrowRight className="size-4 shrink-0" />
        <span className="flex-1 truncate">View all collections</span>
      </SidebarLink>
    </div>
  );
}
