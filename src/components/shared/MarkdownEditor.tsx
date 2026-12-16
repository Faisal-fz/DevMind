"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "cn";
import EditorTabButton from "@/components/shared/EditorTabButton";
import MarkdownPreview from "@/components/shared/MarkdownPreview";
import { Button } from "@/components/ui/button";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";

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
  // Replaces the Write/Preview tabs
  headerTabs?: ReactNode;
  // Shown next to the copy button
  headerAction?: ReactNode;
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
  headerTabs,
  headerAction,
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
          {headerTabs || (
            <>
              {!readOnly && (
                <EditorTabButton
                  label="Write"
                  selected={activeTab === "write"}
                  onSelect={() => setTab("write")}
                />
              )}
              <EditorTabButton
                label="Preview"
                selected={activeTab === "preview"}
                onSelect={readOnly ? undefined : () => setTab("preview")}
              />
            </>
          )}
        </div>
        <div className="ml-auto flex items-center gap-1">
          {headerAction}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => copy(value)}
            disabled={value === ""}
            aria-label="Copy content"
          >
            {copied ? <Check /> : <Copy />}
          </Button>
        </div>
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
