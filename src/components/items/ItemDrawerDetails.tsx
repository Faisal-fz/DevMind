import Link from "next/link";
import { Folder, Tag } from "lucide-react";
import { cn } from "cn";
import ItemContent from "@/components/items/ItemContent";
import ItemDetailSection from "@/components/items/ItemDetailSection";
import ItemDrawerMeta from "@/components/items/ItemDrawerMeta";
import { Badge } from "@/components/ui/badge";
import { getFolderColorClasses, getFolderHref } from "@/lib/constants/folders";
import type { ItemDetailData } from "@/types/items";

interface ItemFolderLinkProps {
  folder: NonNullable<ItemDetailData["folder"]>;
  // Called when the link is followed, so the drawer can close
  onNavigate?: () => void;
}

function ItemFolderLink({ folder, onNavigate }: ItemFolderLinkProps) {
  return (
    <Link
      href={getFolderHref(folder.id)}
      onClick={onNavigate}
      className="inline-flex max-w-full items-center gap-2 rounded-lg border px-3 py-1.5 transition-colors duration-150 hover:bg-muted/50"
    >
      <Folder className={cn("size-4 shrink-0", getFolderColorClasses(folder.color).text)} aria-hidden />
      <span className="truncate">{folder.name}</span>
    </Link>
  );
}

interface ItemDrawerDetailsProps {
  item: ItemDetailData;
  onNavigate?: () => void;
  // Called with AI-written content the user accepted, to review and save in edit mode
  onUseContent: (content: string) => void;
}

export default function ItemDrawerDetails({
  item,
  onNavigate,
  onUseContent,
}: ItemDrawerDetailsProps) {
  return (
    <div className="flex-1 space-y-6 overflow-y-auto p-6">
      {item.description && (
        <ItemDetailSection title="Description">
          <p>{item.description}</p>
        </ItemDetailSection>
      )}

      <ItemDetailSection title="Content">
        <ItemContent item={item} onUseContent={onUseContent} />
      </ItemDetailSection>

      <div className="space-y-6 border-t pt-6">
        {item.folder && (
          <ItemDetailSection title="Folder" icon={Folder}>
            <ItemFolderLink folder={item.folder} onNavigate={onNavigate} />
          </ItemDetailSection>
        )}

        {item.tags.length > 0 && (
          <ItemDetailSection title="Tags" icon={Tag}>
            <div className="flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <Badge key={tag} variant="secondary">
                  {tag}
                </Badge>
              ))}
            </div>
          </ItemDetailSection>
        )}

        <ItemDrawerMeta item={item} />
      </div>
    </div>
  );
}
