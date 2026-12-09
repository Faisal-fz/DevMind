"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { getEditorPreferences, updateEditorPreferences } from "@/actions/editor-preferences";
import {
  DEFAULT_EDITOR_PREFERENCES,
  type EditorPreferences,
} from "@/lib/constants/editor-preferences";
import { GENERIC_ERROR } from "@/lib/constants/errors";

const TOAST_ID = "editor-preferences";

interface Snapshot {
  preferences: EditorPreferences;
  // false until the saved preferences have loaded (defaults are shown meanwhile)
  loaded: boolean;
  // Set when loading the saved preferences failed; cleared when a retry starts
  error: string | null;
}

interface EditorPreferencesContextValue extends Snapshot {
  updatePreference: <K extends keyof EditorPreferences>(key: K, value: EditorPreferences[K]) => void;
  retry: () => void;
}

const LOAD_ERROR = "Couldn't load your editor preferences.";

// One store for the whole tab: every AppShell layout mounts its own provider, and Next keeps
// previous layouts mounted, so per-provider state would go stale after a change on /settings
const SERVER_SNAPSHOT: Snapshot = {
  preferences: DEFAULT_EDITOR_PREFERENCES,
  loaded: false,
  error: null,
};
let snapshot = SERVER_SNAPSHOT;
// Last preferences the server confirmed, restored when a save fails
let confirmed = DEFAULT_EDITOR_PREFERENCES;
// Bumped on every local change, so a load or failed save that started earlier doesn't overwrite it
let version = 0;
// Saves run one at a time, in order, so an older save can't land after a newer one
let saveQueue: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

function setSnapshot(next: Snapshot) {
  snapshot = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function loadPreferences() {
  const startedAt = version;
  if (snapshot.error) setSnapshot({ ...snapshot, error: null });

  let error = LOAD_ERROR;
  try {
    const result = await getEditorPreferences();
    if (startedAt !== version) return;
    if (result.success && result.data) {
      confirmed = result.data;
      setSnapshot({ preferences: result.data, loaded: true, error: null });
      return;
    }
    error = result.error ?? LOAD_ERROR;
  } catch {
    // Network error: fall through to the error state
  }
  if (startedAt !== version) return;
  // Back to the defaults (editors still work), and the settings stay disabled until a retry
  // succeeds, so they can't overwrite the saved values. Also drops a previous user's settings
  confirmed = DEFAULT_EDITOR_PREFERENCES;
  setSnapshot({ preferences: DEFAULT_EDITOR_PREFERENCES, loaded: false, error });
}

async function savePreferences(preferences: EditorPreferences, savedAt: number) {
  let error = GENERIC_ERROR;
  try {
    const result = await updateEditorPreferences(preferences);
    if (result.success && result.data) {
      confirmed = result.data;
      toast.success("Editor preferences saved", { id: TOAST_ID });
      return;
    }
    error = result.error ?? GENERIC_ERROR;
  } catch {
    // Network error: fall through to the error toast
  }
  toast.error(error, { id: TOAST_ID });
  if (savedAt === version) setSnapshot({ ...snapshot, preferences: confirmed });
}

function updatePreference<K extends keyof EditorPreferences>(key: K, value: EditorPreferences[K]) {
  const preferences = { ...snapshot.preferences, [key]: value };
  version += 1;
  const savedAt = version;
  setSnapshot({ ...snapshot, preferences });
  saveQueue = saveQueue.then(() => savePreferences(preferences, savedAt));
}

const EditorPreferencesContext = createContext<EditorPreferencesContextValue | null>(null);

export function EditorPreferencesProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribe, () => snapshot, () => SERVER_SNAPSHOT);

  // Reload on every mount, so signing in as another user in the same tab picks up their settings
  useEffect(() => {
    loadPreferences();
  }, []);

  const value = useMemo(() => ({ ...state, updatePreference, retry: loadPreferences }), [state]);
  return (
    <EditorPreferencesContext.Provider value={value}>{children}</EditorPreferencesContext.Provider>
  );
}

const FALLBACK: EditorPreferencesContextValue = {
  ...SERVER_SNAPSHOT,
  updatePreference: () => {},
  retry: () => {},
};

// Outside a provider (no signed-in shell) editors use the defaults
export function useEditorPreferences(): EditorPreferencesContextValue {
  return useContext(EditorPreferencesContext) ?? FALLBACK;
}
