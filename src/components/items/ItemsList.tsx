import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import ItemCard from "@/components/dashboard/ItemCard";
import FileRow from "@/components/items/FileRow";
import ImageCard from "@/components/items/ImageCard";
import ItemsEmptyState from "@/components/items/ItemsEmptyState";
import Pagination from "@/components/shared/Pagination";
import { hasFolders } from "@/lib/db/folders";
import {
  getFileItemsPage,
  getItemsByTypePage,
  type FileListItem,
  type ItemSummary,
} from "@/lib/db/items";
import { isFolderItemType } from "@/lib/constants/folders";
import { ITEMS_PER_PAGE } from "@/lib/constants/pagination";
import {
  getPageHref,
  getTotalPages,
  parsePageParam,
  type PageSearchParams,
} from "@/lib/pagination";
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
  searchParams: PageSearchParams;
}

export default async function ItemsList({ typeName, searchParams }: ItemsListProps) {
  const pathname = getItemTypeHref(typeName);
  const pageOptions = { page: parsePageParam((await searchParams).page), perPage: ITEMS_PER_PAGE };
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect(`/sign-in?callbackUrl=${pathname}`);

  // Files and images in a folder only show inside that folder
  const filter = isFolderItemType(typeName) ? { folderId: null } : {};

  const paged = { typeName, userId, pathname, page: pageOptions.page };

  if (typeName === "file") {
    const { items, total } = await getFileItemsPage(userId, filter, pageOptions);
    return (
      <PagedItems {...paged} total={total}>
        <FileList files={items} />
      </PagedItems>
    );
  }

  const { items, total } = await getItemsByTypePage(userId, typeName, filter, pageOptions);
  return (
    <PagedItems {...paged} total={total}>
      {typeName === "image" ? (
        <ImageGallery items={items} />
      ) : (
        <div className={GRID_CLASS}>
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </PagedItems>
  );
}

interface PagedItemsProps {
  typeName: ItemTypeName;
  userId: string;
  pathname: string;
  page: number;
  total: number;
  children: React.ReactNode;
}

// The page's list with pagination below, or the empty message when there's nothing at all
function PagedItems({ typeName, userId, pathname, page, total, children }: PagedItemsProps) {
  // Past the last page (e.g. after deleting its only item): go to the last one,
  // which is page 1 when the list is empty
  const totalPages = getTotalPages(total, ITEMS_PER_PAGE);
  if (page > totalPages) redirect(getPageHref(pathname, totalPages));

  if (total === 0) return <EmptyItems typeName={typeName} userId={userId} />;

  return (
    <div className="space-y-4">
      {children}
      <Pagination pathname={pathname} page={page} totalPages={totalPages} />
    </div>
  );
}

interface EmptyItemsProps {
  typeName: ItemTypeName;
  userId: string;
}

async function EmptyItems({ typeName, userId }: EmptyItemsProps) {
  // With folders, an empty list may just mean everything is filed away
  const filed = isFolderItemType(typeName) && (await hasFolders(userId));
  if (!filed) return <ItemsEmptyState typeName={typeName} />;

  return (
    <p className="text-sm text-muted-foreground">
      No {getItemTypeLabel(typeName).toLowerCase()} outside folders.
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
        <div key={index} className="h-32.5 animate-pulse xl:h-[74px] rounded-xl border bg-card" />
      ))}
    </div>
  );
}
