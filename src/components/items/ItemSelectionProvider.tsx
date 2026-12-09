"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";

// dataTransfer type for dragged items, so folder tiles ignore other drags (files, links, text)
export const DRAG_ITEMS_TYPE = "application/x-devmind-items";

interface ItemSelectionContextValue {
  selectMode: boolean;
  selectedIds: ReadonlySet<string>;
  setSelectMode: (selectMode: boolean) => void;
  toggleItem: (itemId: string) => void;
  clearSelection: () => void;
  // Items a drag starting on this item moves: the whole selection if it's selected, else just it
  getDragItemIds: (itemId: string) => string[];
}

const ItemSelectionContext = createContext<ItemSelectionContextValue | null>(null);

interface ItemSelectionProviderProps {
  children: ReactNode;
}

// Select mode and selected file/image items for one page, shared by the cards, folder tiles and bar
export function ItemSelectionProvider({ children }: ItemSelectionProviderProps) {
  const [selectMode, setSelectModeState] = useState(false);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set());

  // Changing ?page= drops the selection (select mode stays on), so moves only touch visible items
  const page = useSearchParams().get("page");
  const [selectionPage, setSelectionPage] = useState(page);
  if (page !== selectionPage) {
    setSelectionPage(page);
    setSelectedIds(new Set());
  }

  const setSelectMode = useCallback((next: boolean) => {
    setSelectModeState(next);
    // Leaving select mode drops the selection
    if (!next) setSelectedIds(new Set());
  }, []);

  const toggleItem = useCallback((itemId: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (!next.delete(itemId)) next.add(itemId);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelectModeState(false);
    setSelectedIds(new Set());
  }, []);

  const getDragItemIds = useCallback(
    (itemId: string) => (selectedIds.has(itemId) ? [...selectedIds] : [itemId]),
    [selectedIds],
  );

  const value = useMemo(
    () => ({ selectMode, selectedIds, setSelectMode, toggleItem, clearSelection, getDragItemIds }),
    [selectMode, selectedIds, setSelectMode, toggleItem, clearSelection, getDragItemIds],
  );

  return <ItemSelectionContext.Provider value={value}>{children}</ItemSelectionContext.Provider>;
}

// null outside a provider (e.g. the dashboard), where cards just open the drawer
export function useItemSelection(): ItemSelectionContextValue | null {
  return useContext(ItemSelectionContext);
}
