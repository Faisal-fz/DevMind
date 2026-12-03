"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { BeforeMount, OnMount } from "@monaco-editor/react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  CODE_EDITOR_MIN_HEIGHT,
  getCodeEditorHeight,
  getMonacoLanguage,
} from "@/lib/code-editor";

const THEME_NAME = "devmind-dark";
const BACKGROUND_VAR = "--color-code-editor";
const COPIED_RESET_MS = 2000;

function EditorSkeleton() {
  return <div className="h-20 w-full animate-pulse bg-muted/30" />;
}

// Monaco touches window/document, so it's only ever loaded in the browser
const Editor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: EditorSkeleton,
});

interface CodeEditorProps {
  value: string;
  language?: string | null;
  readOnly?: boolean;
  onChange?: (value: string) => void;
  ariaLabel?: string;
  invalid?: boolean;
  className?: string;
}

// Background comes from the same CSS variable as the wrapper's bg-code-editor class
function getEditorBackgroundColors(): Record<string, string> {
  const background = getComputedStyle(document.documentElement)
    .getPropertyValue(BACKGROUND_VAR)
    .trim();
  if (!background) return {};
  return { "editor.background": background, "editorGutter.background": background };
}

const defineTheme: BeforeMount = (monaco) => {
  monaco.editor.defineTheme(THEME_NAME, {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: {
      ...getEditorBackgroundColors(),
      "editor.lineHighlightBackground": "#ffffff08",
      "editor.lineHighlightBorder": "#00000000",
      "editorLineNumber.foreground": "#5a5a5a",
      "editorLineNumber.activeForeground": "#a3a3a3",
      "scrollbarSlider.background": "#ffffff1a",
      "scrollbarSlider.hoverBackground": "#ffffff2e",
      "scrollbarSlider.activeBackground": "#ffffff40",
      "scrollbar.shadow": "#00000000",
    },
  });
};

function WindowDots() {
  return (
    <div className="flex items-center gap-1.5" aria-hidden="true">
      <span className="size-3 rounded-full bg-[#ff5f57]" />
      <span className="size-3 rounded-full bg-[#febc2e]" />
      <span className="size-3 rounded-full bg-[#28c840]" />
    </div>
  );
}

export default function CodeEditor({
  value,
  language,
  readOnly = false,
  onChange,
  ariaLabel = "Code",
  invalid = false,
  className,
}: CodeEditorProps) {
  const [height, setHeight] = useState(CODE_EDITOR_MIN_HEIGHT);
  const [copied, setCopied] = useState(false);
  const copiedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Don't leave the "copied" timer running after the editor unmounts
  useEffect(() => {
    return () => {
      if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    };
  }, []);

  // Fluid height: follow the content size until the max height, then scroll
  const handleMount: OnMount = (editor) => {
    setHeight(getCodeEditorHeight(editor.getContentHeight()));
    editor.onDidContentSizeChange((event) => {
      if (event.contentHeightChanged) setHeight(getCodeEditorHeight(event.contentHeight));
    });
  };

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success("Copied to clipboard");
      // Restart the timer on repeat clicks so the check mark stays for the full duration
      if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
      copiedTimeoutRef.current = setTimeout(() => setCopied(false), COPIED_RESET_MS);
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border bg-code-editor",
        invalid && "border-destructive",
        className,
      )}
    >
      <div className="flex items-center gap-3 border-b bg-white/[0.03] px-3 py-2">
        <WindowDots />
        <div className="ml-auto flex items-center gap-1">
          <span className="font-mono text-xs text-muted-foreground">
            {language?.trim() || "plain text"}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={handleCopy}
            disabled={value === ""}
            aria-label="Copy code"
          >
            {copied ? <Check /> : <Copy />}
          </Button>
        </div>
      </div>
      <Editor
        height={height}
        // Edit mode is uncontrolled: feeding typed text back as `value` races Monaco and jumps the cursor
        value={readOnly ? value : undefined}
        defaultValue={readOnly ? undefined : value}
        language={getMonacoLanguage(language)}
        theme={THEME_NAME}
        // Same skeleton while Monaco itself downloads, instead of the library's "Loading..." text
        loading={<EditorSkeleton />}
        beforeMount={defineTheme}
        onMount={handleMount}
        onChange={(next) => onChange?.(next ?? "")}
        options={{
          readOnly,
          domReadOnly: readOnly,
          ariaLabel,
          fontSize: 13,
          lineHeight: 20,
          fontFamily: "var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          stickyScroll: { enabled: false },
          overviewRulerLanes: 0,
          hideCursorInOverviewRuler: true,
          renderLineHighlight: readOnly ? "none" : "line",
          contextmenu: !readOnly,
          padding: { top: 12, bottom: 12 },
          tabSize: 2,
          scrollbar: {
            verticalScrollbarSize: 8,
            horizontalScrollbarSize: 8,
            useShadows: false,
            // Let the drawer/dialog scroll when the editor itself has nothing to scroll
            alwaysConsumeMouseWheel: false,
          },
        }}
      />
    </div>
  );
}
