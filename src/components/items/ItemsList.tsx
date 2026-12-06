import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import ItemCard from "@/components/dashboard/ItemCard";
import ImageCard from "@/components/items/ImageCard";
import { getItemsByType } from "@/lib/db/items";
import { getItemTypeHref, getItemTypeLabel, type ItemTypeName } from "@/lib/constants/item-types";

const SKELETON_COUNT = 6;
const GRID_CLASS = "grid grid-cols-1 gap-3 md:grid-cols-2";
const GALLERY_GRID_CLASS = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";

interface ItemsListProps {
  typeName: ItemTypeName;
}

export default async function ItemsList({ typeName }: ItemsListProps) {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect(`/sign-in?callbackUrl=${getItemTypeHref(typeName)}`);

  const items = await getItemsByType(userId, typeName);

  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No {getItemTypeLabel(typeName).toLowerCase()} yet.
      </p>
    );
  }

  if (typeName === "image") {
    return (
      <div className={GALLERY_GRID_CLASS}>
        {items.map((item) => (
          <ImageCard key={item.id} item={item} />
        ))}
      </div>
    );
  }

  return (
    <div className={GRID_CLASS}>
      {items.map((item) => (
        <ItemCard key={item.id} item={item} />
      ))}
    </div>
  );
}

interface ItemsListSkeletonProps {
  typeName?: ItemTypeName;
}

export function ItemsListSkeleton({ typeName }: ItemsListSkeletonProps) {
  if (typeName === "image") {
    return (
      <div className={GALLERY_GRID_CLASS}>
        {Array.from({ length: SKELETON_COUNT }, (_, index) => (
          <div key={index} className="overflow-hidden rounded-xl border bg-card">
            <div className="aspect-video animate-pulse bg-muted/40" />
            <div className="p-3">
              <div className="h-5 w-2/3 animate-pulse rounded bg-muted/40" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={GRID_CLASS}>
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <div key={index} className="h-[74px] animate-pulse rounded-xl border bg-card" />
      ))}
    </div>
  );
}
