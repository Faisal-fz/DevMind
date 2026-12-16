import Image from "next/image";
import { File as FileIcon } from "lucide-react";
import CodeExplainer from "@/components/ai/CodeExplainer";
import PromptOptimizer from "@/components/ai/PromptOptimizer";
import MarkdownEditor from "@/components/shared/MarkdownEditor";
import { isCodeItemType, isMarkdownItemType } from "@/lib/constants/item-types";
import { formatFileSize } from "@/lib/format";
import { getItemFileUrl } from "@/lib/uploads";
import { isSafeHttpUrl } from "@/lib/url";
import type { ItemDetailData } from "@/types/items";

interface ItemContentProps {
  item: ItemDetailData;
  // Called with AI-written content the user accepted, to review and save in edit mode
  onUseContent: (content: string) => void;
}

// The item's link, file or text, shown by its content type
export default function ItemContent({ item, onUseContent }: ItemContentProps) {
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
