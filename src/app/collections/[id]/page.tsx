import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import CollectionActions from "@/components/collections/CollectionActions";
import ItemCard from "@/components/dashboard/ItemCard";
import { ItemsListSkeleton } from "@/components/items/ItemsList";
import { getCollectionDetail } from "@/lib/db/collections";

export const metadata: Metadata = { title: "Collection | DevMind" };

interface CollectionPageContentProps {
  params: PageProps<"/collections/[id]">["params"];
}

// Reads params and the session inside Suspense so navigation stays instant
async function CollectionPageContent({ params }: CollectionPageContentProps) {
  const { id } = await params;
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect(`/sign-in?callbackUrl=/collections/${id}`);

  const collection = await getCollectionDetail(userId, id);
  if (!collection) notFound();

  const itemCount = collection.items.length;

  return (
    <>
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <h1 className="min-w-0 truncate text-3xl font-bold">{collection.name}</h1>
          <div className="ml-auto">
            <CollectionActions
              collection={{
                id: collection.id,
                name: collection.name,
                description: collection.description,
                isFavorite: collection.isFavorite,
              }}
            />
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          {itemCount} {itemCount === 1 ? "item" : "items"}
        </p>
        {collection.description && (
          <p className="text-muted-foreground">{collection.description}</p>
        )}
      </header>

      {itemCount === 0 ? (
        <p className="text-sm text-muted-foreground">This collection is empty.</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {collection.items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </>
  );
}

function CollectionPageSkeleton() {
  return (
    <>
      <div className="h-9 w-48 animate-pulse rounded-lg bg-card" />
      <ItemsListSkeleton />
    </>
  );
}

export default function CollectionPage({ params }: PageProps<"/collections/[id]">) {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Suspense fallback={<CollectionPageSkeleton />}>
        <CollectionPageContent params={params} />
      </Suspense>
    </div>
  );
}
