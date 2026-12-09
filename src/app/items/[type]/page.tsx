import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cn } from "cn";
import ItemsList, { ItemsListSkeleton } from "@/components/items/ItemsList";
import NewItemDialog from "@/components/items/NewItemDialog";
import { ItemSelectionProvider } from "@/components/items/ItemSelectionProvider";
import SelectModeButton from "@/components/items/SelectModeButton";
import SelectionBar from "@/components/items/SelectionBar";
import FolderDialog from "@/components/folders/FolderDialog";
import FolderTiles, { FolderTilesSkeleton } from "@/components/folders/FolderTiles";
import {
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
  getItemTypeLabel,
  getItemTypeNameFromSlug,
  getItemTypeSingularLabel,
  getItemTypeSlug,
  isCreatableItemType,
} from "@/lib/constants/item-types";

export function generateStaticParams() {
  return Object.keys(ITEM_TYPE_ICONS).map((name) => ({ type: getItemTypeSlug(name) }));
}

export async function generateMetadata({
  params,
}: PageProps<"/items/[type]">): Promise<Metadata> {
  const typeName = getItemTypeNameFromSlug((await params).type);
  return { title: `${typeName ? getItemTypeLabel(typeName) : "Items"} | DevMind` };
}

interface ItemsPageContentProps {
  searchParams: PageProps<"/items/[type]">["searchParams"];
  params: PageProps<"/items/[type]">["params"];
}

// Reads params inside Suspense so navigating between types stays instant.
async function ItemsPageContent({ params, searchParams }: ItemsPageContentProps) {
  const typeName = getItemTypeNameFromSlug((await params).type);
  if (!typeName) notFound();

  const Icon = ITEM_TYPE_ICONS[typeName];
  const isFolderType = typeName === "image" || typeName === "file";

  const content = (
    <>
      <header className="flex items-center gap-3">
        <Icon className={cn("size-7", ITEM_TYPE_TEXT_COLORS[typeName])} />
        <h1 className="text-3xl font-bold">{getItemTypeLabel(typeName)}</h1>
        <div className="ml-auto flex items-center gap-2">
          {isFolderType && <SelectModeButton />}
          {isFolderType && <FolderDialog />}
          {isCreatableItemType(typeName) && (
            <NewItemDialog
              defaultType={typeName}
              label={`New ${getItemTypeSingularLabel(typeName)}`}
            />
          )}
        </div>
      </header>
      {isFolderType && (
        <Suspense fallback={<FolderTilesSkeleton />}>
          <FolderTiles typeName={typeName} />
        </Suspense>
      )}
      <Suspense fallback={<ItemsListSkeleton typeName={typeName} />}>
        <ItemsList typeName={typeName} searchParams={searchParams} />
      </Suspense>
    </>
  );

  // Files and images can be selected and dragged onto folder tiles
  if (!isFolderType) return content;
  return (
    <ItemSelectionProvider>
      {content}
      <SelectionBar />
    </ItemSelectionProvider>
  );
}

function ItemsPageSkeleton() {
  return (
    <>
      <div className="h-9 w-48 animate-pulse rounded-lg bg-card" />
      <ItemsListSkeleton />
    </>
  );
}

export default function ItemsPage({ params, searchParams }: PageProps<"/items/[type]">) {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Suspense fallback={<ItemsPageSkeleton />}>
        <ItemsPageContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
