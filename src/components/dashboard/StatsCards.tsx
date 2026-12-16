import { FolderOpen, FolderHeart, Layers, Star } from "lucide-react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import StatCard, { type StatCardProps } from "@/components/shared/StatCard";
import { getCollectionStats } from "@/lib/db/collections";
import { getItemStats } from "@/lib/db/items";
import { getUserId } from "@/lib/session";

const GRID_CLASS = "grid grid-cols-2 gap-4 lg:grid-cols-4";
const SKELETON_COUNT = 4;

export default async function StatsCards() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const userId = await getUserId();
  if (!userId) redirect("/sign-in?callbackUrl=/dashboard");

  const [itemStats, collectionStats] = await Promise.all([
    getItemStats(userId),
    getCollectionStats(userId),
  ]);

  const cards: StatCardProps[] = [
    { label: "Items", value: itemStats.items, icon: Layers },
    { label: "Collections", value: collectionStats.collections, icon: FolderOpen },
    { label: "Favorite Items", value: itemStats.favoriteItems, icon: Star },
    { label: "Favorite Collections", value: collectionStats.favoriteCollections, icon: FolderHeart },
  ];

  return (
    <div className={GRID_CLASS}>
      {cards.map((card) => (
        <StatCard key={card.label} {...card} />
      ))}
    </div>
  );
}

export function StatsCardsSkeleton() {
  return (
    <div className={GRID_CLASS}>
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <div key={index} className="h-[90px] animate-pulse rounded-xl border bg-card" />
      ))}
    </div>
  );
}
