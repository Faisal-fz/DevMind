import { cn } from "cn";

interface EditorTabButtonProps {
  label: string;
  selected: boolean;
  onSelect?: () => void;
}

// Tab in the header of the Markdown and code editors
export default function EditorTabButton({ label, selected, onSelect }: EditorTabButtonProps) {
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
