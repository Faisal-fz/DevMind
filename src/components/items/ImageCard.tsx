import Image from "next/image";
import { Pin, Star } from "lucide-react";
import type { ItemSummary } from "@/lib/db/items";
import ItemCardButton from "@/components/items/ItemCardButton";
import SelectableItem from "@/components/items/SelectableItem";
import RemoveFromFolderButton from "@/components/folders/RemoveFromFolderButton";
import { getItemFileUrl } from "@/lib/uploads";

interface ImageCardProps {
  item: ItemSummary;
  // On a folder page: show the button that takes the image out of the folder
  inFolder?: boolean;
}

// Thumbnail card for the image gallery; the title button's ::after makes the whole card open the drawer.
export default function ImageCard({ item, inFolder = false }: ImageCardProps) {
  return (
    <SelectableItem
      itemId={item.id}
      as="article"
      className="group relative rounded-xl border bg-card transition-shadow duration-200 hover:shadow-lg"
    >
      <div className="relative aspect-video overflow-hidden rounded-t-xl bg-muted/40">
        {/* Served by the auth-checked proxy, so Next's optimizer can't fetch it */}
        <Image
          src={getItemFileUrl(item.id)}
          alt={item.title}
          fill
          unoptimized
          draggable={false}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
      <div className="flex items-center gap-2 p-3">
        <h3 className="flex min-w-0">
          <ItemCardButton itemId={item.id} title={item.title} />
        </h3>
        {item.isPinned && (
          <Pin className="size-3.5 shrink-0 text-muted-foreground" aria-label="Pinned" />
        )}
        {item.isFavorite && (
          <Star className="size-3.5 shrink-0 fill-yellow-400 text-yellow-400" aria-label="Favorite" />
        )}
        {inFolder && (
          <div className="-my-2 ml-auto">
            <RemoveFromFolderButton itemId={item.id} title={item.title} />
          </div>
        )}
      </div>
    </SelectableItem>
  );
}
