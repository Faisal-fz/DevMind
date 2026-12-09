import type { Monaco } from "@monaco-editor/react";
import type { EditorTheme } from "@/lib/constants/editor-preferences";

// monaco-editor is only a transitive dependency, so take its theme types from @monaco-editor/react
type ThemeData = Parameters<Monaco["editor"]["defineTheme"]>[1];
type ThemeColors = ThemeData["colors"];

// Scrollbars and line highlight shared by every theme, so the editor fits the app's chrome
const SHARED_COLORS: ThemeColors = {
  "editor.lineHighlightBackground": "#ffffff08",
  "editor.lineHighlightBorder": "#00000000",
  "scrollbarSlider.background": "#ffffff1a",
  "scrollbarSlider.hoverBackground": "#ffffff2e",
  "scrollbarSlider.activeBackground": "#ffffff40",
  "scrollbar.shadow": "#00000000",
};

const THEMES: Record<EditorTheme, ThemeData> = {
  "vs-dark": {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: {
      ...SHARED_COLORS,
      "editorLineNumber.foreground": "#5a5a5a",
      "editorLineNumber.activeForeground": "#a3a3a3",
    },
  },
  monokai: {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "", foreground: "f8f8f2" },
      { token: "comment", foreground: "75715e", fontStyle: "italic" },
      { token: "string", foreground: "e6db74" },
      { token: "number", foreground: "ae81ff" },
      { token: "constant", foreground: "ae81ff" },
      { token: "keyword", foreground: "f92672" },
      { token: "operator", foreground: "f92672" },
      { token: "type", foreground: "66d9ef", fontStyle: "italic" },
      { token: "tag", foreground: "f92672" },
      { token: "attribute.name", foreground: "a6e22e" },
      { token: "attribute.value", foreground: "e6db74" },
      { token: "regexp", foreground: "e6db74" },
      { token: "delimiter", foreground: "f8f8f2" },
    ],
    colors: {
      ...SHARED_COLORS,
      "editor.background": "#272822",
      "editor.foreground": "#f8f8f2",
      "editor.selectionBackground": "#49483e",
      "editorCursor.foreground": "#f8f8f0",
      "editorLineNumber.foreground": "#90908a",
      "editorLineNumber.activeForeground": "#c2c2bf",
    },
  },
  "github-dark": {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "", foreground: "e6edf3" },
      { token: "comment", foreground: "8b949e", fontStyle: "italic" },
      { token: "string", foreground: "a5d6ff" },
      { token: "number", foreground: "79c0ff" },
      { token: "constant", foreground: "79c0ff" },
      { token: "keyword", foreground: "ff7b72" },
      { token: "operator", foreground: "ff7b72" },
      { token: "type", foreground: "ffa657" },
      { token: "tag", foreground: "7ee787" },
      { token: "attribute.name", foreground: "79c0ff" },
      { token: "attribute.value", foreground: "a5d6ff" },
      { token: "regexp", foreground: "a5d6ff" },
      { token: "delimiter", foreground: "e6edf3" },
    ],
    colors: {
      ...SHARED_COLORS,
      "editor.background": "#0d1117",
      "editor.foreground": "#e6edf3",
      "editor.selectionBackground": "#264f78",
      "editorCursor.foreground": "#e6edf3",
      "editorLineNumber.foreground": "#6e7681",
      "editorLineNumber.activeForeground": "#e6edf3",
    },
  },
};

// Wrapper/header background per theme, matching each theme's editor.background
// (vs-dark uses the app's own editor background, the --color-code-editor variable)
export const EDITOR_THEME_BACKGROUND_CLASSES: Record<EditorTheme, string> = {
  "vs-dark": "bg-code-editor",
  monokai: "bg-[#272822]",
  "github-dark": "bg-[#0d1117]",
};

// Prefixed so our definitions never clash with Monaco's built-in theme names
export function getMonacoThemeName(theme: string): string {
  return `devmind-${theme}`;
}

// appBackground is the --color-code-editor value, applied to vs-dark so the default look matches the app
export function getMonacoThemes(appBackground?: string): [string, ThemeData][] {
  return Object.entries(THEMES).map(([theme, data]) => {
    if (theme !== "vs-dark" || !appBackground) return [getMonacoThemeName(theme), data];
    const colors = {
      ...data.colors,
      "editor.background": appBackground,
      "editorGutter.background": appBackground,
    };
    return [getMonacoThemeName(theme), { ...data, colors }];
  });
}
