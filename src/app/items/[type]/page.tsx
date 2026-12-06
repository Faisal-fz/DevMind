import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cn } from "cn";
import ItemsList, { ItemsListSkeleton } from "@/components/items/ItemsList";
import NewItemDialog from "@/components/items/NewItemDialog";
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
  params: PageProps<"/items/[type]">["params"];
}

// Reads params inside Suspense so navigating between types stays instant.
async function ItemsPageContent({ params }: ItemsPageContentProps) {
  const typeName = getItemTypeNameFromSlug((await params).type);
  if (!typeName) notFound();

  const Icon = ITEM_TYPE_ICONS[typeName];

  return (
    <>
      <header className="flex items-center gap-3">
        <Icon className={cn("size-7", ITEM_TYPE_TEXT_COLORS[typeName])} />
        <h1 className="text-3xl font-bold">{getItemTypeLabel(typeName)}</h1>
        {/* Files and images need uploads, so they can't be created yet */}
        {isCreatableItemType(typeName) && (
          <div className="ml-auto">
            <NewItemDialog
              defaultType={typeName}
              label={`New ${getItemTypeSingularLabel(typeName)}`}
            />
          </div>
        )}
      </header>
      <Suspense fallback={<ItemsListSkeleton typeName={typeName} />}>
        <ItemsList typeName={typeName} />
      </Suspense>
    </>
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

export default function ItemsPage({ params }: PageProps<"/items/[type]">) {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Suspense fallback={<ItemsPageSkeleton />}>
        <ItemsPageContent params={params} />
      </Suspense>
    </div>
  );
}
