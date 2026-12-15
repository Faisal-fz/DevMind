export const CODE_EDITOR_MAX_HEIGHT = 400;
export const CODE_EDITOR_MIN_HEIGHT = 80;

// Short names and aliases people type into the language field, mapped to Monaco language ids
const LANGUAGE_ALIASES: Record<string, string> = {
  js: "javascript",
  jsx: "javascript",
  ts: "typescript",
  tsx: "typescript",
  py: "python",
  rb: "ruby",
  rs: "rust",
  sh: "shell",
  bash: "shell",
  zsh: "shell",
  ps: "powershell",
  ps1: "powershell",
  pwsh: "powershell",
  yml: "yaml",
  md: "markdown",
  cs: "csharp",
  "c#": "csharp",
  "c++": "cpp",
  golang: "go",
  kt: "kotlin",
  dockerfile: "dockerfile",
  docker: "dockerfile",
  htm: "html",
  postgres: "pgsql",
  postgresql: "pgsql",
};

// Monaco languages we highlight; anything else falls back to plain text
const MONACO_LANGUAGES = new Set([
  "javascript",
  "typescript",
  "python",
  "ruby",
  "rust",
  "go",
  "java",
  "kotlin",
  "csharp",
  "cpp",
  "c",
  "php",
  "swift",
  "shell",
  "powershell",
  "sql",
  "pgsql",
  "mysql",
  "json",
  "yaml",
  "xml",
  "html",
  "css",
  "scss",
  "less",
  "markdown",
  "dockerfile",
  "graphql",
  "ini",
  "dart",
  "elixir",
  "hcl",
  "lua",
  "perl",
  "r",
  "scala",
]);

export function getMonacoLanguage(language: string | null | undefined): string {
  const normalized = language?.trim().toLowerCase();
  if (!normalized) return "plaintext";
  const id = LANGUAGE_ALIASES[normalized] ?? normalized;
  return MONACO_LANGUAGES.has(id) ? id : "plaintext";
}

// Editor grows with its content, but never past the max height (it scrolls from there)
export function getCodeEditorHeight(contentHeight: number): number {
  if (!Number.isFinite(contentHeight)) return CODE_EDITOR_MIN_HEIGHT;
  return Math.min(CODE_EDITOR_MAX_HEIGHT, Math.max(CODE_EDITOR_MIN_HEIGHT, Math.ceil(contentHeight)));
}

// 1.5x the font size, rounded, so larger fonts don't overlap their lines
export function getEditorLineHeight(fontSize: number): number {
  return Math.round(fontSize * 1.5);
}
