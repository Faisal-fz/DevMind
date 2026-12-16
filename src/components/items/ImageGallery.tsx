import ImageCard from "@/components/items/ImageCard";
import type { ItemSummary } from "@/lib/db/items";

export const IMAGE_GALLERY_CLASS = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";

interface ImageGalleryProps {
  items: ItemSummary[];
  // On a folder page, cards get a "remove from folder" button
  inFolder?: boolean;
}

export default function ImageGallery({ items, inFolder }: ImageGalleryProps) {
  return (
    <div className={IMAGE_GALLERY_CLASS}>
      {items.map((item) => (
        <ImageCard key={item.id} item={item} inFolder={inFolder} />
      ))}
    </div>
  );
}
