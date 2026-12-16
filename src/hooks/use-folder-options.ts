"use client";

import { useEffect, useState } from "react";
import { getFolderOptions } from "@/actions/folders";
import type { FolderOption } from "@/types/folders";

const LOAD_ERROR = "Couldn't load your folders.";

export interface FolderOptionsState {
  // null while loading
  folders: FolderOption[] | null;
  error: string | null;
}

// Loads the user's folders the first time `enabled` is true, e.g. once a file or image is chosen
export function useFolderOptions(enabled: boolean): FolderOptionsState {
  const [state, setState] = useState<FolderOptionsState>({ folders: null, error: null });
  const [requested, setRequested] = useState(false);

  if (enabled && !requested) setRequested(true);

  useEffect(() => {
    if (!requested) return;
    let ignore = false;

    getFolderOptions()
      .then((result) => {
        if (ignore) return;
        setState(
          result.success && result.data
            ? { folders: result.data, error: null }
            : { folders: [], error: result.error ?? LOAD_ERROR },
        );
      })
      .catch(() => {
        if (!ignore) setState({ folders: [], error: LOAD_ERROR });
      });

    return () => {
      ignore = true;
    };
  }, [requested]);

  return state;
}
