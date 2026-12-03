"use client";

import { useState } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { transformMarkdownUrl } from "@/lib/markdown";

type Tab = "write" | "preview";

interface MarkdownEditorProps {
  value: string;
  readOnly?: boolean;
  onChange?: (value: string) => void;
  id?: string;
  ariaLabel?: string;
  "aria-describedby"?: string;
  invalid?: boolean;
  className?: string;
}

const MARKDOWN_COMPONENTS: Components = {
  // Links open in a new tab; unsafe URLs lose their href in urlTransform, so render them as text
  a({ href, children }) {
    if (!href) return <span>{children}</span>;
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  },
};

function MarkdownPreview({ value }: { value: string }) {
  if (value.trim() === "") {
    return <p className="px-4 py-3 text-sm text-muted-foreground">Nothing to preview.</p>;
  }
  return (
    <div className="markdown-preview max-h-[400px] overflow-y-auto px-4 py-3">
      {/* Raw HTML in the markdown is skipped, never rendered */}
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        urlTransform={transformMarkdownUrl}
        components={MARKDOWN_COMPONENTS}
      >
        {value}
      </Markdown>
    </div>
  );
}

interface TabButtonProps {
  label: string;
  selected: boolean;
  onSelect?: () => void;
}

function TabButton({ label, selected, onSelect }: TabButtonProps) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onSelect}
      className={cn(
        "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
        selected ? "bg-white/10 text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}

export default function MarkdownEditor({
  value,
  readOnly = false,
  onChange,
  id,
  ariaLabel = "Markdown",
  "aria-describedby": ariaDescribedBy,
  invalid = false,
  className,
}: MarkdownEditorProps) {
  const [tab, setTab] = useState<Tab>(readOnly ? "preview" : "write");
  const { copied, copy } = useCopyToClipboard();
  const activeTab: Tab = readOnly ? "preview" : tab;

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border bg-code-editor",
        invalid && "border-destructive",
        className,
      )}
    >
      <div className="flex items-center gap-3 border-b bg-white/[0.03] px-3 py-1.5">
        <div role="tablist" aria-label={`${ariaLabel} view`} className="flex items-center gap-1">
          {!readOnly && (
            <TabButton label="Write" selected={activeTab === "write"} onSelect={() => setTab("write")} />
          )}
          <TabButton
            label="Preview"
            selected={activeTab === "preview"}
            onSelect={readOnly ? undefined : () => setTab("preview")}
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="ml-auto"
          onClick={() => copy(value)}
          disabled={value === ""}
          aria-label="Copy content"
        >
          {copied ? <Check /> : <Copy />}
        </Button>
      </div>

      {activeTab === "write" ? (
        <textarea
          id={id}
          aria-label={id ? undefined : ariaLabel}
          aria-describedby={ariaDescribedBy}
          aria-invalid={invalid || undefined}
          spellCheck={false}
          placeholder="Write in Markdown..."
          // Grows with its content up to 400px, then scrolls (same as CodeEditor)
          className="block field-sizing-content max-h-[400px] min-h-20 w-full resize-none bg-transparent px-4 py-3 font-mono text-[13px] leading-5 outline-none placeholder:text-muted-foreground"
          value={value}
          onChange={(event) => onChange?.(event.target.value)}
        />
      ) : (
        <MarkdownPreview value={value} />
      )}
    </div>
  );
}
