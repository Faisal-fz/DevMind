import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import FolderDropTarget from "@/components/folders/FolderDropTarget";
import FolderTile from "@/components/folders/FolderTile";
import { getFolders } from "@/lib/db/folders";
import { getItemTypeHref } from "@/lib/constants/item-types";

const SKELETON_COUNT = 4;
const TILE_GRID_CLASS = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4";

interface FolderTilesProps {
  typeName: "image" | "file";
}

// Folder row above the /items/images and /items/files lists; nothing when the user has no folders
export default async function FolderTiles({ typeName }: FolderTilesProps) {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect(`/sign-in?callbackUrl=${getItemTypeHref(typeName)}`);

  const folders = await getFolders(userId);
  if (folders.length === 0) return null;

  return (
    <section aria-label="Folders" className="space-y-3">
      <h2 className="text-lg font-semibold">Folders</h2>
      <div className={TILE_GRID_CLASS}>
        {folders.map((folder) => (
          <FolderDropTarget key={folder.id} folderId={folder.id} folderName={folder.name}>
            <FolderTile folder={folder} typeName={typeName} />
          </FolderDropTarget>
        ))}
      </div>
    </section>
  );
}

export function FolderTilesSkeleton() {
  return (
    <div className={TILE_GRID_CLASS}>
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-xl border bg-card">
          <div className="aspect-video animate-pulse bg-muted/40" />
          <div className="p-3">
            <div className="h-5 w-2/3 animate-pulse rounded bg-muted/40" />
          </div>
        </div>
      ))}
    </div>
  );
}
