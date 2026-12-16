import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { transformMarkdownUrl } from "@/lib/markdown";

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

interface MarkdownPreviewProps {
  value: string;
}

export default function MarkdownPreview({ value }: MarkdownPreviewProps) {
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
