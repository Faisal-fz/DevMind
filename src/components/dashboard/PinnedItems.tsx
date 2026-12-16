import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Pin } from "lucide-react";
import DashboardSection from "@/components/dashboard/DashboardSection";
import ItemCard from "@/components/dashboard/ItemCard";
import { getPinnedItems } from "@/lib/db/items";
import { getUserId } from "@/lib/session";

export default async function PinnedItems() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const userId = await getUserId();
  if (!userId) redirect("/sign-in?callbackUrl=/dashboard");

  const items = await getPinnedItems(userId);

  if (items.length === 0) {
    return null;
  }

  return (
    <DashboardSection title="Pinned" icon={Pin}>
      <div className="space-y-3">
        {items.map((item) => (
          <ItemCard key={item.id} item={item} />
        ))}
      </div>
    </DashboardSection>
  );
}
