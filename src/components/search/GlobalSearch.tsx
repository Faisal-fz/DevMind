"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Kbd } from "@/components/ui/kbd";
import { CommandDialog } from "@/components/ui/command";
import { useItemDrawer } from "@/components/items/ItemDrawerProvider";
import SearchPaletteCommand from "@/components/search/SearchPaletteCommand";
import { useSearchData } from "@/hooks/use-search-data";

function isPaletteShortcut(event: KeyboardEvent): boolean {
  return event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey) && !event.altKey;
}

// Whether a dialog other than the palette (new item, drawer, delete confirmation...) is open,
// so the shortcut doesn't stack the palette on top of it (and Ctrl+K reaches the editor there)
function isOtherDialogOpen(): boolean {
  const dialogs = document.querySelectorAll('[role="dialog"][data-open], [role="alertdialog"][data-open]');
  return [...dialogs].some((dialog) => !dialog.querySelector("[cmdk-root]"));
}

// The top bar's search field: opens the command palette on click or Cmd+K / Ctrl+K
export default function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const pendingHref = useRef<string | null>(null);
  const router = useRouter();
  const { openItem } = useItemDrawer();
  const { data, error, refresh } = useSearchData();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!isPaletteShortcut(event) || isOtherDialogOpen()) return;
      event.preventDefault();
      setOpen((current) => !current);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Refresh in the background on every open (click or shortcut) so new, edited or deleted items show up
  useEffect(() => {
    if (open) refresh();
  }, [open, refresh]);

  function selectItem(itemId: string) {
    setOpen(false);
    openItem(itemId);
  }

  function selectCollection(collectionId: string) {
    pendingHref.current = `/collections/${encodeURIComponent(collectionId)}`;
    setOpen(false);
  }

  // Navigate once the close animation is done: Next keeps the previous page mounted but hidden,
  // and a palette hidden mid-animation would still be open when the user comes back
  function handleOpenChangeComplete(isOpen: boolean) {
    const href = pendingHref.current;
    pendingHref.current = null;
    if (!isOpen && href) router.push(href);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search items and collections"
        aria-keyshortcuts="Meta+K Control+K"
        className="relative flex h-9 w-full max-w-md min-w-0 items-center rounded-lg border border-input bg-transparent pr-12 pl-9 text-left text-sm text-muted-foreground transition-colors outline-none hover:bg-input/30 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
      >
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <span className="truncate">Search items and collections...</span>
        <Kbd className="absolute top-1/2 right-2 -translate-y-1/2">⌘K</Kbd>
      </button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        onOpenChangeComplete={handleOpenChangeComplete}
        title="Search"
        description="Search your items and collections"
        className="sm:max-w-xl"
      >
        {/* Rendered only while open, so the query starts empty every time */}
        <SearchPaletteCommand
          data={data}
          error={error}
          onSelectItem={selectItem}
          onSelectCollection={selectCollection}
        />
      </CommandDialog>
    </>
  );
}
