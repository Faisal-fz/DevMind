import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cn } from "cn";
import { auth } from "@/auth";
import UpgradePrompt from "@/components/billing/UpgradePrompt";
import ItemsList from "@/components/items/ItemsList";
import ItemsListSkeleton from "@/components/items/ItemsListSkeleton";
import NewItemButton from "@/components/items/NewItemButton";
import { ItemSelectionProvider } from "@/components/items/ItemSelectionProvider";
import SelectModeButton from "@/components/items/SelectModeButton";
import SelectionBar from "@/components/items/SelectionBar";
import FolderDialog from "@/components/folders/FolderDialog";
import FolderTiles, { FolderTilesSkeleton } from "@/components/folders/FolderTiles";
import { canViewItemType } from "@/lib/billing/limits";
import {
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
  getItemTypeHref,
  getItemTypeLabel,
  getItemTypeNameFromSlug,
  getItemTypeSingularLabel,
  getItemTypeSlug,
  isCreatableItemType,
  isProItemType,
  type ItemTypeName,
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

async function canViewPage(typeName: ItemTypeName): Promise<boolean> {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect(`/sign-in?callbackUrl=${getItemTypeHref(typeName)}`);
  return (await canViewItemType(userId, typeName)).allowed;
}

// Reads params inside Suspense so navigating between types stays instant.
async function ItemsPageContent({ params, searchParams }: ItemsPageContentProps) {
  const typeName = getItemTypeNameFromSlug((await params).type);
  if (!typeName) notFound();

  // Only Pro types need the check, so the other pages keep their prerendered header
  if (isProItemType(typeName) && !(await canViewPage(typeName))) {
    return <UpgradePrompt typeName={typeName} />;
  }

  const Icon = ITEM_TYPE_ICONS[typeName];
  const isFolderType = typeName === "image" || typeName === "file";

  const content = (
    <>
      <header className="flex flex-wrap items-center gap-3">
        <Icon className={cn("size-7", ITEM_TYPE_TEXT_COLORS[typeName])} />
        <h1 className="text-3xl font-bold">{getItemTypeLabel(typeName)}</h1>
        <div className="ml-auto flex items-center gap-2">
          {isFolderType && <SelectModeButton />}
          {isFolderType && <FolderDialog />}
          {isCreatableItemType(typeName) && (
            // Hidden while ItemsEmptyState shows, since it has the same button
            <div className="group-has-[[data-empty-state]]/items:hidden">
              <NewItemButton
                defaultType={typeName}
                label={`New ${getItemTypeSingularLabel(typeName)}`}
                shortLabel="New"
              />
            </div>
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
    <div className="group/items mx-auto max-w-7xl space-y-6">
      <Suspense fallback={<ItemsPageSkeleton />}>
        <ItemsPageContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
