import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import CollectionGrid from "@/components/collections/CollectionGrid";
import { getRecentCollections } from "@/lib/db/collections";

export default async function RecentCollections() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/sign-in?callbackUrl=/dashboard");

  const collections = await getRecentCollections(userId);
  return <CollectionGrid collections={collections} />;
}
