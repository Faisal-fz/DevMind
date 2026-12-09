"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import type { BeforeMount, OnMount } from "@monaco-editor/react";
import { Check, Copy } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { useEditorPreferences } from "@/components/shared/EditorPreferencesContext";
import {
  CODE_EDITOR_MIN_HEIGHT,
  getCodeEditorHeight,
  getEditorLineHeight,
  getMonacoLanguage,
} from "@/lib/code-editor";
import {
  EDITOR_THEME_BACKGROUND_CLASSES,
  getMonacoThemeName,
  getMonacoThemes,
} from "@/lib/editor-themes";

const BACKGROUND_VAR = "--color-code-editor";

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

// Every theme is defined up front, so switching themes later only needs the theme prop.
// vs-dark takes the same CSS variable as the wrapper's bg-code-editor class
const defineThemes: BeforeMount = (monaco) => {
  const appBackground = getComputedStyle(document.documentElement)
    .getPropertyValue(BACKGROUND_VAR)
    .trim();
  for (const [name, data] of getMonacoThemes(appBackground || undefined)) {
    monaco.editor.defineTheme(name, data);
  }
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
  const { copied, copy } = useCopyToClipboard();
  const { preferences } = useEditorPreferences();

  // Fluid height: follow the content size until the max height, then scroll
  const handleMount: OnMount = (editor) => {
    setHeight(getCodeEditorHeight(editor.getContentHeight()));
    editor.onDidContentSizeChange((event) => {
      if (event.contentHeightChanged) setHeight(getCodeEditorHeight(event.contentHeight));
    });
  };

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border",
        EDITOR_THEME_BACKGROUND_CLASSES[preferences.theme],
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
            onClick={() => copy(value)}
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
        theme={getMonacoThemeName(preferences.theme)}
        // Same skeleton while Monaco itself downloads, instead of the library's "Loading..." text
        loading={<EditorSkeleton />}
        beforeMount={defineThemes}
        onMount={handleMount}
        onChange={(next) => onChange?.(next ?? "")}
        options={{
          readOnly,
          domReadOnly: readOnly,
          ariaLabel,
          fontSize: preferences.fontSize,
          lineHeight: getEditorLineHeight(preferences.fontSize),
          fontFamily: "var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
          minimap: { enabled: preferences.minimap },
          wordWrap: preferences.wordWrap ? "on" : "off",
          scrollBeyondLastLine: false,
          stickyScroll: { enabled: false },
          overviewRulerLanes: 0,
          hideCursorInOverviewRuler: true,
          renderLineHighlight: readOnly ? "none" : "line",
          contextmenu: !readOnly,
          padding: { top: 12, bottom: 12 },
          tabSize: preferences.tabSize,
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
