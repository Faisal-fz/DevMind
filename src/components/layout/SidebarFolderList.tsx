import { connection } from "next/server";
import { Folder } from "lucide-react";
import { cn } from "cn";
import SidebarLink from "@/components/layout/SidebarLink";
import FavoriteStar from "@/components/shared/FavoriteStar";
import { getSidebarFolders } from "@/lib/db/folders";
import { getFolderColorClasses, getFolderHref } from "@/lib/constants/folders";
import { getUserId } from "@/lib/session";

// The session user's folders, favorites first
export default async function SidebarFolderList() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const userId = await getUserId();
  if (!userId) return null;

  const folders = await getSidebarFolders(userId);
  if (folders.length === 0) {
    return <p className="px-2 py-1.5 text-sm text-muted-foreground">No folders yet</p>;
  }

  return (
    <ul className="space-y-0.5">
      {folders.map((folder) => (
        <li key={folder.id}>
          <SidebarLink href={getFolderHref(folder.id)}>
            <Folder
              className={cn("size-4 shrink-0", getFolderColorClasses(folder.color).text)}
              aria-hidden
            />
            <span className="flex-1 truncate">{folder.name}</span>
            {folder.isFavorite ? (
              <FavoriteStar />
            ) : (
              <span className="text-xs text-muted-foreground tabular-nums">
                {folder.itemCount}
              </span>
            )}
          </SidebarLink>
        </li>
      ))}
    </ul>
  );
}
