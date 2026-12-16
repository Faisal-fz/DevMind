import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  File as FileIcon,
  Folder,
  FolderOpen,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";
import CodeExplainer from "@/components/ai/CodeExplainer";
import PromptOptimizer from "@/components/ai/PromptOptimizer";
import { Badge } from "@/components/ui/badge";
import MarkdownEditor from "@/components/shared/MarkdownEditor";
import { isCodeItemType, isMarkdownItemType } from "@/lib/constants/item-types";
import { getFolderColorClasses, getFolderHref } from "@/lib/constants/folders";
import { formatFileSize } from "@/lib/format";
import { getItemFileUrl } from "@/lib/uploads";
import { isSafeHttpUrl } from "@/lib/url";
import type { ItemDetailData } from "@/types/items";

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

interface ItemDrawerDetailsProps {
  item: ItemDetailData;
}

interface ItemFolderLinkProps {
  folder: NonNullable<ItemDetailData["folder"]>;
  // Called when the link is followed, so the drawer can close
  onNavigate?: () => void;
}

interface DetailSectionProps {
  title: string;
  icon?: LucideIcon;
  children: ReactNode;
}

function DetailSection({ title, icon: Icon, children }: DetailSectionProps) {
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-2 text-sm text-muted-foreground">
        {Icon && <Icon className="size-4" />}
        {title}
      </h3>
      {children}
    </section>
  );
}

interface ItemContentProps extends ItemDrawerDetailsProps {
  onUseContent: (content: string) => void;
}

function ItemContent({ item, onUseContent }: ItemContentProps) {
  if (item.contentType === "URL" && item.url) {
    if (!isSafeHttpUrl(item.url)) return <p className="break-all">{item.url}</p>;
    return (
      <a
        href={item.url}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all text-link underline-offset-4 hover:underline"
      >
        {item.url}
      </a>
    );
  }

  if (item.contentType === "FILE" && item.fileName) {
    return (
      <div className="space-y-3">
        {item.typeName === "image" && (
          <div className="relative h-72 overflow-hidden rounded-lg border bg-muted/40">
            {/* Served by the auth-checked proxy, so Next's optimizer can't fetch it */}
            <Image
              src={getItemFileUrl(item.id)}
              alt={item.title}
              fill
              unoptimized
              className="object-contain"
            />
          </div>
        )}
        <div className="flex items-center gap-3 rounded-lg border p-3">
          <FileIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <div className="min-w-0">
            <p className="truncate">{item.fileName}</p>
            {item.fileSize !== null && (
              <p className="text-xs text-muted-foreground">{formatFileSize(item.fileSize)}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!item.content) return <p className="text-muted-foreground">No content.</p>;

  if (isCodeItemType(item.typeName)) {
    return (
      <CodeExplainer
        key={item.id}
        type={item.typeName}
        content={item.content}
        language={item.language}
      />
    );
  }

  if (item.typeName === "prompt") {
    return <PromptOptimizer key={item.id} content={item.content} onUse={onUseContent} />;
  }

  if (isMarkdownItemType(item.typeName)) {
    return <MarkdownEditor value={item.content} readOnly ariaLabel="Content" />;
  }

  return (
    <div className="rounded-lg border bg-muted/40 p-4 leading-relaxed whitespace-pre-wrap">
      {item.content}
    </div>
  );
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

interface ItemDrawerDetailsViewProps extends ItemDrawerDetailsProps {
  onNavigate?: () => void;
  // Called with AI-written content the user accepted, to review and save in edit mode
  onUseContent: (content: string) => void;
}

export default function ItemDrawerDetails({
  item,
  onNavigate,
  onUseContent,
}: ItemDrawerDetailsViewProps) {
  return (
    <div className="flex-1 space-y-6 overflow-y-auto p-6">
      {item.description && (
        <DetailSection title="Description">
          <p>{item.description}</p>
        </DetailSection>
      )}

      <DetailSection title="Content">
        <ItemContent item={item} onUseContent={onUseContent} />
      </DetailSection>

      <div className="space-y-6 border-t pt-6">
        {item.folder && (
          <DetailSection title="Folder" icon={Folder}>
            <ItemFolderLink folder={item.folder} onNavigate={onNavigate} />
          </DetailSection>
        )}

        {item.tags.length > 0 && (
          <DetailSection title="Tags" icon={Tag}>
            <div className="flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <Badge key={tag} variant="secondary">
                  {tag}
                </Badge>
              ))}
            </div>
          </DetailSection>
        )}

        <ItemDrawerMeta item={item} />
      </div>
    </div>
  );
}

// Collections and dates: display only in both view and edit mode
export function ItemDrawerMeta({ item }: ItemDrawerDetailsProps) {
  return (
    <>
      {item.collections.length > 0 && (
        <DetailSection title="Collections" icon={FolderOpen}>
          <div className="flex flex-wrap gap-1.5">
            {item.collections.map((collection) => (
              <Badge key={collection.id} variant="outline">
                {collection.name}
              </Badge>
            ))}
          </div>
        </DetailSection>
      )}

      <DetailSection title="Details" icon={Calendar}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-muted-foreground">Created</dt>
          <dd className="text-right">{DATE_FORMAT.format(new Date(item.createdAt))}</dd>
          <dt className="text-muted-foreground">Updated</dt>
          <dd className="text-right">{DATE_FORMAT.format(new Date(item.updatedAt))}</dd>
        </dl>
      </DetailSection>
    </>
  );
}
