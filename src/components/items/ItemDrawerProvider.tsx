"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import ItemDrawer from "@/components/items/ItemDrawer";
import type { ItemDetailData, ItemDetailResponse } from "@/types/items";

const LOAD_ERROR = "Couldn't load this item. Please try again.";

interface ItemDrawerContextValue {
  openItem: (itemId: string) => void;
}

interface ItemDrawerProviderProps {
  children: ReactNode;
}

const ItemDrawerContext = createContext<ItemDrawerContextValue | null>(null);

type FetchResult = { data: ItemDetailData; error?: never } | { data?: never; error: string };

async function fetchItemDetail(itemId: string): Promise<FetchResult> {
  try {
    const response = await fetch(`/api/items/${encodeURIComponent(itemId)}`);
    const body = (await response.json()) as ItemDetailResponse;
    if (!response.ok || !body.data) return { error: body.error ?? LOAD_ERROR };
    return { data: body.data };
  } catch {
    // Network failure or a non-JSON response
    return { error: LOAD_ERROR };
  }
}

export function ItemDrawerProvider({ children }: ItemDrawerProviderProps) {
  const [open, setOpen] = useState(false);
  const [item, setItem] = useState<ItemDetailData | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Only the latest click may update the drawer, so a slow earlier response can't overwrite it
  const latestRequest = useRef(0);

  const openItem = useCallback(async (itemId: string) => {
    const requestId = ++latestRequest.current;
    setItem(null);
    setError(null);
    setOpen(true);

    const result = await fetchItemDetail(itemId);
    if (requestId !== latestRequest.current) return;
    if (result.data) setItem(result.data);
    else setError(result.error);
  }, []);

  // A save that finishes after another item was opened must not replace that item in the drawer
  const handleItemUpdated = useCallback((updated: ItemDetailData) => {
    setItem((current) => (current?.id === updated.id ? updated : current));
  }, []);

  // Only the favorite flag changes, and only if that item is still the one in the drawer
  const handleFavoriteChange = useCallback((itemId: string, isFavorite: boolean) => {
    setItem((current) => (current?.id === itemId ? { ...current, isFavorite } : current));
  }, []);

  // Same for the pin flag
  const handlePinChange = useCallback((itemId: string, isPinned: boolean) => {
    setItem((current) => (current?.id === itemId ? { ...current, isPinned } : current));
  }, []);

  // The item is gone, so close the drawer; its content stays until the close animation ends
  const handleItemDeleted = useCallback(() => setOpen(false), []);

  const value = useMemo(() => ({ openItem }), [openItem]);

  return (
    <ItemDrawerContext.Provider value={value}>
      {children}
      <ItemDrawer
        open={open}
        onOpenChange={setOpen}
        item={item}
        error={error}
        onItemUpdated={handleItemUpdated}
        onItemDeleted={handleItemDeleted}
        onFavoriteChange={handleFavoriteChange}
        onPinChange={handlePinChange}
      />
    </ItemDrawerContext.Provider>
  );
}

export function useItemDrawer(): ItemDrawerContextValue {
  const context = useContext(ItemDrawerContext);
  if (!context) {
    throw new Error("useItemDrawer must be used within an ItemDrawerProvider");
  }
  return context;
}
