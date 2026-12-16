import { redirect } from "next/navigation";
import { connection } from "next/server";
import FileList from "@/components/items/FileList";
import ImageGallery from "@/components/items/ImageGallery";
import ItemGrid from "@/components/items/ItemGrid";
import ItemsEmptyState from "@/components/items/ItemsEmptyState";
import Pagination from "@/components/shared/Pagination";
import { hasFolders } from "@/lib/db/folders";
import { getFileItemsPage, getItemsByTypePage } from "@/lib/db/items";
import { isFolderItemType } from "@/lib/constants/folders";
import { ITEMS_PER_PAGE } from "@/lib/constants/pagination";
import {
  getPageHref,
  getTotalPages,
  parsePageParam,
  type PageSearchParams,
} from "@/lib/pagination";
import { getItemTypeHref, getItemTypeLabel, type ItemTypeName } from "@/lib/constants/item-types";
import { getUserId } from "@/lib/session";

interface ItemsListProps {
  typeName: ItemTypeName;
  searchParams: PageSearchParams;
}

export default async function ItemsList({ typeName, searchParams }: ItemsListProps) {
  const pathname = getItemTypeHref(typeName);
  const pageOptions = { page: parsePageParam((await searchParams).page), perPage: ITEMS_PER_PAGE };
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const userId = await getUserId();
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
      {typeName === "image" ? <ImageGallery items={items} /> : <ItemGrid items={items} />}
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
