import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import CollectionGrid, { CollectionGridSkeleton } from "@/components/collections/CollectionGrid";
import Pagination from "@/components/shared/Pagination";
import { COLLECTIONS_PER_PAGE } from "@/lib/constants/pagination";
import { getCollectionsPage } from "@/lib/db/collections";
import {
  getPageHref,
  getTotalPages,
  parsePageParam,
  type PageSearchParams,
} from "@/lib/pagination";

export const metadata: Metadata = { title: "Collections | DevMind" };

const COLLECTIONS_PATH = "/collections";

async function CollectionsList({ searchParams }: { searchParams: PageSearchParams }) {
  const page = parsePageParam((await searchParams).page);
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect(`/sign-in?callbackUrl=${COLLECTIONS_PATH}`);

  const { items, total } = await getCollectionsPage(userId, { page, perPage: COLLECTIONS_PER_PAGE });

  // Past the last page (e.g. after deleting its only collection): go to the last one
  const totalPages = getTotalPages(total, COLLECTIONS_PER_PAGE);
  if (page > totalPages) redirect(getPageHref(COLLECTIONS_PATH, totalPages));

  return (
    <div className="space-y-4">
      <CollectionGrid collections={items} />
      <Pagination pathname={COLLECTIONS_PATH} page={page} totalPages={totalPages} />
    </div>
  );
}

export default function CollectionsPage({ searchParams }: PageProps<"/collections">) {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <h1 className="text-3xl font-bold">Collections</h1>
      <Suspense fallback={<CollectionGridSkeleton />}>
        <CollectionsList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
