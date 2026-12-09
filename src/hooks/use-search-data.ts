"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSearchData } from "@/actions/search";
import type { SearchData } from "@/types/search";

const LOAD_ERROR = "Couldn't load search results.";

interface SearchDataState {
  // null until the first load finishes
  data: SearchData | null;
  error: string | null;
}

interface UseSearchData extends SearchDataState {
  // Reloads in the background (the current data stays visible); skipped while a load is running
  refresh: () => void;
}

async function fetchSearchData(): Promise<SearchDataState> {
  try {
    const result = await getSearchData();
    return result.success && result.data
      ? { data: result.data, error: null }
      : { data: null, error: result.error ?? LOAD_ERROR };
  } catch {
    return { data: null, error: LOAD_ERROR };
  }
}

// Pre-fetches the command palette's search data when the app shell mounts
export function useSearchData(): UseSearchData {
  const [state, setState] = useState<SearchDataState>({ data: null, error: null });
  // Opening the palette while the first load (or a refresh) is running reuses it instead of fetching twice
  const loading = useRef(false);

  const load = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    const next = await fetchSearchData();
    loading.current = false;
    // Keep showing the last good data if a refresh fails
    setState((current) => (next.data || !current.data ? next : current));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, refresh: load };
}
