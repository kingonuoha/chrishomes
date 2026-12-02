"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import type { PropertySummary } from "@/types/property";
import {
  createSavedProperty,
  parseSavedPayload,
  SAVED_MAX_ITEMS,
  SAVED_STORAGE_KEY,
  serializeSavedPayload,
  type SavedProperty,
} from "@/lib/saved";

const SAVED_CHANGE_EVENT = "chrishomes-saved-change";
const EMPTY_SAVED: SavedProperty[] = [];

interface SavedContextValue {
  items: SavedProperty[];
  count: number;
  isSaved: (id: string) => boolean;
  toggle: (property: PropertySummary) => void;
  remove: (id: string) => void;
  clear: () => void;
}

const SavedContext = createContext<SavedContextValue | null>(null);

let savedCache: { raw: string | null; items: SavedProperty[] } | null = null;

function getSavedSnapshot(): SavedProperty[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SAVED_STORAGE_KEY);
  } catch {
    raw = null;
  }

  if (!savedCache || savedCache.raw !== raw) {
    savedCache = { raw, items: parseSavedPayload(raw) };
  }

  return savedCache.items;
}

const getServerSavedSnapshot = (): SavedProperty[] => EMPTY_SAVED;

function subscribeSaved(callback: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SAVED_STORAGE_KEY) callback();
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(SAVED_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(SAVED_CHANGE_EVENT, callback);
  };
}

function writeSaved(items: SavedProperty[]): void {
  const serialized = serializeSavedPayload(items);
  try {
    window.localStorage.setItem(SAVED_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage failures (quota / private mode); the toast still informs the user.
  }
  savedCache = { raw: serialized, items };
  window.dispatchEvent(new Event(SAVED_CHANGE_EVENT));
}

export function SavedProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(
    subscribeSaved,
    getSavedSnapshot,
    getServerSavedSnapshot,
  );

  const isSaved = useCallback((id: string) => items.some((item) => item.id === id), [items]);

  const toggle = useCallback((property: PropertySummary) => {
    const current = getSavedSnapshot();

    if (current.some((item) => item.id === property.id)) {
      writeSaved(current.filter((item) => item.id !== property.id));
      toast("Removed from saved properties");
      return;
    }

    const next = [
      createSavedProperty(property),
      ...current.filter((item) => item.id !== property.id),
    ].slice(0, SAVED_MAX_ITEMS);

    writeSaved(next);
    toast.success("Saved to your properties");
  }, []);

  const remove = useCallback((id: string) => {
    writeSaved(getSavedSnapshot().filter((item) => item.id !== id));
  }, []);

  const clear = useCallback(() => {
    writeSaved([]);
  }, []);

  const value = useMemo(
    () => ({ items, count: items.length, isSaved, toggle, remove, clear }),
    [items, isSaved, toggle, remove, clear],
  );

  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export function useSaved(): SavedContextValue {
  const context = useContext(SavedContext);
  if (!context) {
    throw new Error("useSaved must be used within a SavedProvider");
  }
  return context;
}
