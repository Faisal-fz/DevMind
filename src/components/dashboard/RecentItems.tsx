import { redirect } from "next/navigation";
import { connection } from "next/server";
import ItemCard from "@/components/dashboard/ItemCard";
import { getRecentItems } from "@/lib/db/items";
import { getUserId } from "@/lib/session";

const SKELETON_COUNT = 5;

export default async function RecentItems() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const userId = await getUserId();
  if (!userId) redirect("/sign-in?callbackUrl=/dashboard");

  const items = await getRecentItems(userId);

  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">No items yet.</p>;
  }

  return (
    <div className="space-y-3">
      {items.map((item) => (
        <ItemCard key={item.id} item={item} />
      ))}
    </div>
  );
}

export function RecentItemsSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <div key={index} className="h-32.5 animate-pulse sm:h-[74px] rounded-xl border bg-card" />
      ))}
    </div>
  );
}
