import type { ReactNode } from "react";
import { Calendar, FolderOpen, Tag, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import CodeEditor from "@/components/shared/CodeEditor";
import MarkdownEditor from "@/components/shared/MarkdownEditor";
import { isCodeItemType, isMarkdownItemType } from "@/lib/constants/item-types";
import { formatFileSize } from "@/lib/format";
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

function ItemContent({ item }: ItemDrawerDetailsProps) {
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
      <p>
        {item.fileName}
        {item.fileSize !== null && (
          <span className="text-muted-foreground"> · {formatFileSize(item.fileSize)}</span>
        )}
      </p>
    );
  }

  if (!item.content) return <p className="text-muted-foreground">No content.</p>;

  if (isCodeItemType(item.typeName)) {
    return <CodeEditor value={item.content} language={item.language} readOnly ariaLabel="Content" />;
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

export default function ItemDrawerDetails({ item }: ItemDrawerDetailsProps) {
  return (
    <div className="flex-1 space-y-6 overflow-y-auto p-6">
      {item.description && (
        <DetailSection title="Description">
          <p>{item.description}</p>
        </DetailSection>
      )}

      <DetailSection title="Content">
        <ItemContent item={item} />
      </DetailSection>

      <div className="space-y-6 border-t pt-6">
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
