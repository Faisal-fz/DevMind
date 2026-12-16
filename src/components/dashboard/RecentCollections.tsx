import { redirect } from "next/navigation";
import { connection } from "next/server";
import CollectionGrid from "@/components/collections/CollectionGrid";
import { getRecentCollections } from "@/lib/db/collections";
import { getUserId } from "@/lib/session";

export default async function RecentCollections() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const userId = await getUserId();
  if (!userId) redirect("/sign-in?callbackUrl=/dashboard");

  const collections = await getRecentCollections(userId);
  return <CollectionGrid collections={collections} />;
}
