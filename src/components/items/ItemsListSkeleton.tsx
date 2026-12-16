import { FILE_LIST_CLASS } from "@/components/items/FileList";
import { IMAGE_GALLERY_CLASS } from "@/components/items/ImageGallery";
import { ITEM_GRID_CLASS } from "@/components/items/ItemGrid";
import type { ItemTypeName } from "@/lib/constants/item-types";

const SKELETON_COUNT = 6;

interface ItemsListSkeletonProps {
  typeName?: ItemTypeName;
}

// Placeholders in the shape of the type's list
export default function ItemsListSkeleton({ typeName }: ItemsListSkeletonProps) {
  if (typeName === "file") {
    return (
      <ul className={FILE_LIST_CLASS}>
        {Array.from({ length: SKELETON_COUNT }, (_, index) => (
          <li key={index} className="flex items-center gap-3 px-3 py-3">
            <div className="size-10 shrink-0 animate-pulse rounded-lg bg-muted" />
            <div className="h-5 flex-1 animate-pulse rounded bg-muted/60" />
          </li>
        ))}
      </ul>
    );
  }

  if (typeName === "image") {
    return (
      <div className={IMAGE_GALLERY_CLASS}>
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
    <div className={ITEM_GRID_CLASS}>
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <div key={index} className="h-32.5 animate-pulse xl:h-[74px] rounded-xl border bg-card" />
      ))}
    </div>
  );
}
