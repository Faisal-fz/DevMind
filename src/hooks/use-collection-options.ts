"use client";

import { useEffect, useState } from "react";
import { getCollectionOptions } from "@/actions/collections";
import type { CollectionOption } from "@/types/collections";

const LOAD_ERROR = "Couldn't load your collections.";

interface CollectionOptionsState {
  // null while loading
  collections: CollectionOption[] | null;
  error: string | null;
}

// Loads the user's collections once, when the form that needs them mounts
export function useCollectionOptions(): CollectionOptionsState {
  const [state, setState] = useState<CollectionOptionsState>({ collections: null, error: null });

  useEffect(() => {
    let ignore = false;

    getCollectionOptions()
      .then((result) => {
        if (ignore) return;
        setState(
          result.success && result.data
            ? { collections: result.data, error: null }
            : { collections: [], error: result.error ?? LOAD_ERROR },
        );
      })
      .catch(() => {
        if (!ignore) setState({ collections: [], error: LOAD_ERROR });
      });

    return () => {
      ignore = true;
    };
  }, []);

  return state;
}
