"use client";

import { useMemo, useState } from "react";
import { Folder, Search } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import {
  getItemTypeSingularLabel,
  isItemTypeName,
  ITEM_TYPE_ICONS,
  ITEM_TYPE_TEXT_COLORS,
} from "@/lib/constants/item-types";
import { formatCount } from "@/lib/format";
import { searchPalette } from "@/lib/search-palette";
import type { SearchCollection, SearchData, SearchItem } from "@/types/search";

interface SearchPaletteCommandProps {
  // null until the first load finishes
  data: SearchData | null;
  error: string | null;
  onSelectItem: (itemId: string) => void;
  onSelectCollection: (collectionId: string) => void;
}

function ItemResults({ items, onSelect }: { items: SearchItem[]; onSelect: (id: string) => void }) {
  if (items.length === 0) return null;

  return (
    <CommandGroup heading="Items">
      {items.map((item) => {
        const Icon = isItemTypeName(item.typeName) ? ITEM_TYPE_ICONS[item.typeName] : Search;
        const color = isItemTypeName(item.typeName) ? ITEM_TYPE_TEXT_COLORS[item.typeName] : "";
        return (
          <CommandItem key={item.id} value={`item:${item.id}`} onSelect={() => onSelect(item.id)}>
            <Icon className={color} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate">{item.title}</p>
              {item.preview && (
                <p className="truncate text-xs text-muted-foreground">{item.preview}</p>
              )}
            </div>
            <CommandShortcut className="tracking-normal">
              {getItemTypeSingularLabel(item.typeName)}
            </CommandShortcut>
          </CommandItem>
        );
      })}
    </CommandGroup>
  );
}

function CollectionResults({
  collections,
  onSelect,
}: {
  collections: SearchCollection[];
  onSelect: (id: string) => void;
}) {
  if (collections.length === 0) return null;

  return (
    <CommandGroup heading="Collections">
      {collections.map((collection) => (
        <CommandItem
          key={collection.id}
          value={`collection:${collection.id}`}
          onSelect={() => onSelect(collection.id)}
        >
          <Folder className="text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{collection.name}</span>
          <CommandShortcut className="tracking-normal">
            {formatCount(collection.itemCount, "item")}
          </CommandShortcut>
        </CommandItem>
      ))}
    </CommandGroup>
  );
}

// Filtering is done by searchPalette (cmdk 1.1's own group sorting doesn't reorder groups),
// so cmdk only handles the input, keyboard navigation and selection
export default function SearchPaletteCommand({
  data,
  error,
  onSelectItem,
  onSelectCollection,
}: SearchPaletteCommandProps) {
  const [search, setSearch] = useState("");
  const results = useMemo(() => (data ? searchPalette(data, search) : null), [data, search]);

  const items = <ItemResults items={results?.items ?? []} onSelect={onSelectItem} />;
  const collections = (
    <CollectionResults collections={results?.collections ?? []} onSelect={onSelectCollection} />
  );

  return (
    <Command shouldFilter={false}>
      <CommandInput
        value={search}
        onValueChange={setSearch}
        placeholder="Search items and collections..."
      />
      <CommandList className="max-h-96">
        <CommandEmpty>{data ? "No results found." : (error ?? "Loading...")}</CommandEmpty>
        {results?.collectionsFirst ? (
          <>
            {collections}
            {items}
          </>
        ) : (
          <>
            {items}
            {collections}
          </>
        )}
      </CommandList>
    </Command>
  );
}
