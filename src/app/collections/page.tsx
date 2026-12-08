import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import CollectionGrid, { CollectionGridSkeleton } from "@/components/collections/CollectionGrid";
import { getCollections } from "@/lib/db/collections";

export const metadata: Metadata = { title: "Collections | DevMind" };

async function CollectionsList() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/sign-in?callbackUrl=/collections");

  const collections = await getCollections(userId);
  return <CollectionGrid collections={collections} />;
}

export default function CollectionsPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <h1 className="text-3xl font-bold">Collections</h1>
      <Suspense fallback={<CollectionGridSkeleton />}>
        <CollectionsList />
      </Suspense>
    </div>
  );
}
