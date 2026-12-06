import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import ItemCard from "@/components/dashboard/ItemCard";
import FileRow from "@/components/items/FileRow";
import ImageCard from "@/components/items/ImageCard";
import { hasFolders } from "@/lib/db/folders";
import { getFileItems, getItemsByType, type FileListItem, type ItemSummary } from "@/lib/db/items";
import { isFolderItemType } from "@/lib/constants/folders";
import { getItemTypeHref, getItemTypeLabel, type ItemTypeName } from "@/lib/constants/item-types";

const SKELETON_COUNT = 6;
const GRID_CLASS = "grid grid-cols-1 gap-3 md:grid-cols-2";
const GALLERY_GRID_CLASS = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";
const FILE_LIST_CLASS = "divide-y rounded-xl border bg-card p-1";

interface ImageGalleryProps {
  items: ItemSummary[];
  // On a folder page, cards get a "remove from folder" button
  inFolder?: boolean;
}

export function ImageGallery({ items, inFolder }: ImageGalleryProps) {
  return (
    <div className={GALLERY_GRID_CLASS}>
      {items.map((item) => (
        <ImageCard key={item.id} item={item} inFolder={inFolder} />
      ))}
    </div>
  );
}

interface FileListProps {
  files: FileListItem[];
  // On a folder page, rows get a "remove from folder" button
  inFolder?: boolean;
}

export function FileList({ files, inFolder }: FileListProps) {
  return (
    <ul className={FILE_LIST_CLASS}>
      {files.map((item) => (
        <FileRow key={item.id} item={item} inFolder={inFolder} />
      ))}
    </ul>
  );
}

interface ItemsListProps {
  typeName: ItemTypeName;
}

export default async function ItemsList({ typeName }: ItemsListProps) {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect(`/sign-in?callbackUrl=${getItemTypeHref(typeName)}`);

  // Files and images in a folder only show inside that folder
  const filter = isFolderItemType(typeName) ? { folderId: null } : {};

  if (typeName === "file") {
    const files = await getFileItems(userId, filter);
    if (files.length === 0) return <EmptyItems typeName={typeName} userId={userId} />;
    return <FileList files={files} />;
  }

  const items = await getItemsByType(userId, typeName, filter);
  if (items.length === 0) return <EmptyItems typeName={typeName} userId={userId} />;

  if (typeName === "image") return <ImageGallery items={items} />;

  return (
    <div className={GRID_CLASS}>
      {items.map((item) => (
        <ItemCard key={item.id} item={item} />
      ))}
    </div>
  );
}

interface EmptyItemsProps extends ItemsListProps {
  userId: string;
}

async function EmptyItems({ typeName, userId }: EmptyItemsProps) {
  const label = getItemTypeLabel(typeName).toLowerCase();
  // With folders, an empty list may just mean everything is filed away
  const filed = isFolderItemType(typeName) && (await hasFolders(userId));

  return (
    <p className="text-sm text-muted-foreground">
      {filed ? `No ${label} outside folders.` : `No ${label} yet.`}
    </p>
  );
}

interface ItemsListSkeletonProps {
  typeName?: ItemTypeName;
}

export function ItemsListSkeleton({ typeName }: ItemsListSkeletonProps) {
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
