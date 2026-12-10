import { cn } from "cn";
import { Sparkles } from "lucide-react";

type TokenKind = "keyword" | "function" | "type" | "number";

const TOKEN_COLORS: Record<TokenKind, string> = {
  keyword: "text-[#c586c0]",
  function: "text-[#dcdcaa]",
  type: "text-[#4ec9b0]",
  number: "text-[#b5cea8]",
};

const CODE_TOKENS: readonly (readonly [text: string, kind?: TokenKind])[] = [
  ["export function", "keyword"],
  [" "],
  ["useDebounce", "function"],
  ["<"],
  ["T", "type"],
  [">(value: "],
  ["T", "type"],
  [", delay = "],
  ["300", "number"],
  [") {\n  "],
  ["const", "keyword"],
  [" [debounced, setDebounced] = "],
  ["useState", "function"],
  ["(value);\n\n  "],
  ["useEffect", "function"],
  ["(() "],
  ["=>", "keyword"],
  [" {\n    "],
  ["const", "keyword"],
  [" id = "],
  ["setTimeout", "function"],
  ["(() "],
  ["=>", "keyword"],
  [" "],
  ["setDebounced", "function"],
  ["(value), delay);\n    "],
  ["return", "keyword"],
  [" () "],
  ["=>", "keyword"],
  [" "],
  ["clearTimeout", "function"],
  ["(id);\n  }, [value, delay]);\n\n  "],
  ["return", "keyword"],
  [" debounced;\n}"],
];

// Tags pop in one after another once the editor has faded in
const AI_TAGS = [
  { name: "react", delay: "delay-600" },
  { name: "hooks", delay: "delay-780" },
  { name: "typescript", delay: "delay-960" },
  { name: "debounce", delay: "delay-1140" },
  { name: "performance", delay: "delay-1320" },
] as const;

export default function AiEditorPreview() {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/20 bg-code-editor">
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <span className="size-3 rounded-full bg-[#ff5f57]" />
        <span className="size-3 rounded-full bg-[#febc2e]" />
        <span className="size-3 rounded-full bg-[#28c840]" />
        <span className="ml-auto font-mono text-xs text-muted-foreground">useDebounce.ts</span>
      </div>
      <pre
        tabIndex={0}
        role="region"
        aria-label="Code example"
        className="overflow-x-auto px-4 py-5 font-mono text-xs leading-[1.7] text-neutral-300 sm:text-[0.8125rem]"
      >
        <code>
          {CODE_TOKENS.map(([text, kind], index) => (
            <span key={index} className={kind && TOKEN_COLORS[kind]}>
              {text}
            </span>
          ))}
        </code>
      </pre>
      <div className="border-t bg-prompt/10 p-4">
        <p className="flex items-center gap-2 text-sm font-medium text-violet-300">
          <Sparkles className="size-4" />
          AI Generated Tags
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {AI_TAGS.map(({ name, delay }) => (
            <li
              key={name}
              className={cn(
                "rounded-md bg-prompt/20 px-2.5 py-1 font-mono text-xs in-data-[reveal=hidden]:scale-85 in-data-[reveal=hidden]:opacity-0 in-data-[reveal=visible]:transition-[opacity,scale] in-data-[reveal=visible]:duration-250",
                delay,
              )}
            >
              {name}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
