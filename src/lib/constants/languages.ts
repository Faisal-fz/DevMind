export interface LanguageOption {
  // Saved on the item and shown as its badge
  value: string;
  label: string;
}

// Choices in the Language dropdown. Each one must be a language getMonacoLanguage highlights.
export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { value: "bash", label: "Bash / Shell" },
  { value: "c", label: "C" },
  { value: "csharp", label: "C#" },
  { value: "cpp", label: "C++" },
  { value: "css", label: "CSS" },
  { value: "dart", label: "Dart" },
  { value: "dockerfile", label: "Dockerfile" },
  { value: "elixir", label: "Elixir" },
  { value: "go", label: "Go" },
  { value: "graphql", label: "GraphQL" },
  { value: "hcl", label: "HCL / Terraform" },
  { value: "html", label: "HTML" },
  { value: "ini", label: "INI" },
  { value: "java", label: "Java" },
  { value: "javascript", label: "JavaScript" },
  { value: "json", label: "JSON" },
  { value: "kotlin", label: "Kotlin" },
  { value: "less", label: "Less" },
  { value: "lua", label: "Lua" },
  { value: "markdown", label: "Markdown" },
  { value: "mysql", label: "MySQL" },
  { value: "perl", label: "Perl" },
  { value: "php", label: "PHP" },
  { value: "pgsql", label: "PostgreSQL" },
  { value: "powershell", label: "PowerShell" },
  { value: "python", label: "Python" },
  { value: "r", label: "R" },
  { value: "ruby", label: "Ruby" },
  { value: "rust", label: "Rust" },
  { value: "scala", label: "Scala" },
  { value: "scss", label: "SCSS" },
  { value: "sql", label: "SQL" },
  { value: "swift", label: "Swift" },
  { value: "typescript", label: "TypeScript" },
  { value: "xml", label: "XML" },
  { value: "yaml", label: "YAML" },
];

// Languages used to be typed in, so an item can have one that isn't an option (e.g. "ts").
// It's listed first, so the dropdown can show it and the item keeps it until another is chosen.
export function getLanguageOptions(current?: string | null): readonly LanguageOption[] {
  if (!current || LANGUAGE_OPTIONS.some((option) => option.value === current)) {
    return LANGUAGE_OPTIONS;
  }
  return [{ value: current, label: current }, ...LANGUAGE_OPTIONS];
}
