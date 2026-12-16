import { cn } from "cn";
import NewItemButton from "@/components/items/NewItemButton";
import {
  ITEM_TYPE_BG_COLORS,
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
  getItemTypeLabel,
  getItemTypeSingularLabel,
  type ItemTypeName,
} from "@/lib/constants/item-types";

const EMPTY_HINTS: Record<ItemTypeName, string> = {
  snippet: "Save code you reuse, so you never have to write it twice.",
  prompt: "Keep the AI prompts that work well, ready to copy.",
  command: "Save the terminal commands you keep looking up.",
  note: "Write down ideas, steps and things to remember.",
  file: "Upload documents, configs and templates you need often.",
  image: "Upload screenshots, diagrams and designs.",
  link: "Save docs, tools and articles you want to find again.",
};

interface ItemsEmptyStateProps {
  typeName: ItemTypeName;
}

// Shown on /items/[type] when the user has no items of that type. The page header hides its own
// create button while data-empty-state is on the page.
export default function ItemsEmptyState({ typeName }: ItemsEmptyStateProps) {
  const Icon = ITEM_TYPE_ICONS[typeName];
  const buttonLabel = `New ${getItemTypeSingularLabel(typeName)}`;

  return (
    <section
      data-empty-state
      className="flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center"
    >
      <div className={cn("rounded-full p-4", ITEM_TYPE_BG_COLORS[typeName])}>
        <Icon className={cn("size-8", ITEM_TYPE_TEXT_COLORS[typeName])} aria-hidden />
      </div>
      <h2 className="mt-4 text-lg font-semibold">
        No {getItemTypeLabel(typeName).toLowerCase()} yet
      </h2>
      <p className="mt-1 mb-6 max-w-sm text-sm text-muted-foreground">{EMPTY_HINTS[typeName]}</p>
      <NewItemButton defaultType={typeName} label={buttonLabel} shortLabel={buttonLabel} />
    </section>
  );
}
