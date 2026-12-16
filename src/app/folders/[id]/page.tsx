import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Folder } from "lucide-react";
import { cn } from "cn";
import { auth } from "@/auth";
import DeleteFolderDialog from "@/components/folders/DeleteFolderDialog";
import FolderDialog from "@/components/folders/FolderDialog";
import FolderFavoriteButton from "@/components/folders/FolderFavoriteButton";
import FileList from "@/components/items/FileList";
import ImageGallery from "@/components/items/ImageGallery";
import ItemsListSkeleton from "@/components/items/ItemsListSkeleton";
import NewItemButton from "@/components/items/NewItemButton";
import { ItemSelectionProvider } from "@/components/items/ItemSelectionProvider";
import SelectModeButton from "@/components/items/SelectModeButton";
import SelectionBar from "@/components/items/SelectionBar";
import { getFolderDetail } from "@/lib/db/folders";
import {
  FOLDER_ITEM_TYPES,
  getFolderColorClasses,
  getFolderHref,
} from "@/lib/constants/folders";
import { getItemTypeHref } from "@/lib/constants/item-types";

export const metadata: Metadata = { title: "Folder | DevMind" };

interface FolderSectionProps {
  title: string;
  children: ReactNode;
}

function FolderSection({ title, children }: FolderSectionProps) {
  return (
    <section aria-label={title} className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

interface FolderPageContentProps {
  params: PageProps<"/folders/[id]">["params"];
}

// Reads params and the session inside Suspense so navigation stays instant
async function FolderPageContent({ params }: FolderPageContentProps) {
  const { id } = await params;
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect(`/sign-in?callbackUrl=${getFolderHref(id)}`);

  const folder = await getFolderDetail(userId, id);
  if (!folder) notFound();

  const colors = getFolderColorClasses(folder.color);
  const itemCount = folder.images.length + folder.files.length;
  const isEmpty = itemCount === 0;
  // After deleting, go back to the page its items will show up on
  const redirectTo = getItemTypeHref(
    folder.files.length > 0 && folder.images.length === 0 ? "file" : "image",
  );

  return (
    <ItemSelectionProvider>
      <header className="flex items-center gap-3">
        <Folder className={cn("size-7 shrink-0", colors.text)} aria-hidden />
        <h1 className="min-w-0 truncate text-3xl font-bold">{folder.name}</h1>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {!isEmpty && <SelectModeButton />}
          <FolderFavoriteButton folderId={folder.id} isFavorite={folder.isFavorite} />
          <FolderDialog folder={folder} />
          <DeleteFolderDialog
            folderId={folder.id}
            folderName={folder.name}
            itemCount={itemCount}
            redirectTo={redirectTo}
          />
          <NewItemButton
            defaultType="image"
            types={FOLDER_ITEM_TYPES}
            defaultFolder={{ id: folder.id, name: folder.name, color: folder.color }}
            label="Add Item"
          />
        </div>
      </header>

      {isEmpty && <p className="text-sm text-muted-foreground">This folder is empty.</p>}

      {folder.images.length > 0 && (
        <FolderSection title="Images">
          <ImageGallery items={folder.images} inFolder />
        </FolderSection>
      )}

      {folder.files.length > 0 && (
        <FolderSection title="Files">
          <FileList files={folder.files} inFolder />
        </FolderSection>
      )}

      <SelectionBar currentFolderId={folder.id} />
    </ItemSelectionProvider>
  );
}

function FolderPageSkeleton() {
  return (
    <>
      <div className="h-9 w-48 animate-pulse rounded-lg bg-card" />
      <ItemsListSkeleton typeName="image" />
    </>
  );
}

export default function FolderPage({ params }: PageProps<"/folders/[id]">) {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <Suspense fallback={<FolderPageSkeleton />}>
        <FolderPageContent params={params} />
      </Suspense>
    </div>
  );
}
