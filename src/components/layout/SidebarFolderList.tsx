import Link from "next/link";
import { connection } from "next/server";
import { Folder, Star } from "lucide-react";
import { cn } from "cn";
import { auth } from "@/auth";
import { getFolders } from "@/lib/db/folders";
import { getFolderColorClasses, getFolderHref } from "@/lib/constants/folders";

const SKELETON_COUNT = 3;
const LINK_CLASS =
  "flex items-center gap-3 rounded-md px-2 py-1.5 text-sm transition-colors duration-150 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground";

// The session user's folders, favorites first
export default async function SidebarFolderList() {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const folders = await getFolders(userId);
  if (folders.length === 0) {
    return <p className="px-2 py-1.5 text-sm text-muted-foreground">No folders yet</p>;
  }

  return (
    <ul className="space-y-0.5">
      {folders.map((folder) => (
        <li key={folder.id}>
          <Link href={getFolderHref(folder.id)} className={LINK_CLASS}>
            <Folder
              className={cn("size-4 shrink-0", getFolderColorClasses(folder.color).text)}
              aria-hidden
            />
            <span className="flex-1 truncate">{folder.name}</span>
            {folder.isFavorite ? (
              <Star className="size-3.5 fill-yellow-400 text-yellow-400" aria-label="Favorite" />
            ) : (
              <span className="text-xs text-muted-foreground tabular-nums">
                {folder.imageCount + folder.fileCount}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function SidebarFolderListSkeleton() {
  return (
    <ul className="space-y-0.5">
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <li key={index} className="h-8 animate-pulse rounded-md bg-sidebar-accent/50" />
      ))}
    </ul>
  );
}
