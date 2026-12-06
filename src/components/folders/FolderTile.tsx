import Image from "next/image";
import Link from "next/link";
import { Folder, Star } from "lucide-react";
import { cn } from "cn";
import type { FolderSummary } from "@/lib/db/folders";
import { formatFolderCount, getFolderColorClasses, getFolderHref } from "@/lib/constants/folders";
import { getItemFileUrl } from "@/lib/uploads";

interface FolderTileProps {
  folder: FolderSummary;
  // The page's type, whose count the tile shows
  typeName: "image" | "file";
}

export default function FolderTile({ folder, typeName }: FolderTileProps) {
  const colors = getFolderColorClasses(folder.color);
  const count = typeName === "image" ? folder.imageCount : folder.fileCount;

  return (
    <Link
      href={getFolderHref(folder.id)}
      className="group block rounded-xl border bg-card transition-shadow duration-200 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <div
        className={cn(
          "relative flex aspect-video items-center justify-center overflow-hidden rounded-t-xl",
          colors.tint,
        )}
      >
        {folder.coverImageId ? (
          // Served by the auth-checked proxy, so Next's optimizer can't fetch it
          <Image
            src={getItemFileUrl(folder.coverImageId)}
            alt=""
            fill
            unoptimized
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <Folder className={cn("size-10", colors.text)} aria-hidden />
        )}
      </div>
      <div className="flex items-center gap-2 p-3">
        <Folder className={cn("size-4 shrink-0", colors.text)} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{folder.name}</p>
          <p className="text-xs text-muted-foreground">{formatFolderCount(count, typeName)}</p>
        </div>
        {folder.isFavorite && (
          <Star className="size-3.5 shrink-0 fill-yellow-400 text-yellow-400" aria-label="Favorite" />
        )}
      </div>
    </Link>
  );
}
