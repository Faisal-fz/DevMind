import { Download, Pin, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import ItemCardButton from "@/components/items/ItemCardButton";
import SelectableItem from "@/components/items/SelectableItem";
import RemoveFromFolderButton from "@/components/folders/RemoveFromFolderButton";
import type { FileListItem } from "@/lib/db/items";
import { FILE_ICONS, getFileIconKind } from "@/lib/file-icons";
import { formatFileSize } from "@/lib/format";
import { getItemFileUrl } from "@/lib/uploads";

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

interface FileRowProps {
  item: FileListItem;
  // On a folder page: show the button that takes the file out of the folder
  inFolder?: boolean;
}

// One row of the /items/files list. The title button's ::after covers the row to open the drawer;
// the download link sits above that overlay (relative z-10), so clicking it only downloads.
export default function FileRow({ item, inFolder = false }: FileRowProps) {
  const Icon = FILE_ICONS[getFileIconKind(item.fileName)];
  const size = item.fileSize === null ? "—" : formatFileSize(item.fileSize);
  const date = DATE_FORMAT.format(item.createdAt);

  return (
    <SelectableItem
      itemId={item.id}
      as="li"
      className="relative flex items-center gap-3 rounded-xl px-3 py-3 transition-colors duration-150 hover:bg-muted/50"
    >
      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
        <Icon className="size-5 text-muted-foreground" aria-hidden />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="flex min-w-0">
              <ItemCardButton itemId={item.id} title={item.title} />
            </h3>
            {item.isPinned && (
              <Pin className="size-3.5 shrink-0 text-muted-foreground" aria-label="Pinned" />
            )}
            {item.isFavorite && (
              <Star className="size-3.5 shrink-0 fill-yellow-400 text-yellow-400" aria-label="Favorite" />
            )}
          </div>
          {item.fileName && item.fileName !== item.title && (
            <p className="truncate text-sm text-muted-foreground">{item.fileName}</p>
          )}
        </div>
        <p className="text-xs text-muted-foreground sm:w-20 sm:shrink-0 sm:text-right sm:text-sm">
          {size}
        </p>
        <time
          dateTime={item.createdAt.toISOString()}
          className="text-xs text-muted-foreground sm:w-28 sm:shrink-0 sm:text-right sm:text-sm"
        >
          {date}
        </time>
      </div>

      {inFolder && <RemoveFromFolderButton itemId={item.id} title={item.title} />}

      {item.hasFile && (
        <Button
          variant="ghost"
          size="icon"
          className="relative z-10 shrink-0"
          aria-label={`Download ${item.fileName ?? item.title}`}
          nativeButton={false}
          render={<a href={getItemFileUrl(item.id, { download: true })} download={item.fileName ?? true} />}
        >
          <Download />
        </Button>
      )}
    </SelectableItem>
  );
}
