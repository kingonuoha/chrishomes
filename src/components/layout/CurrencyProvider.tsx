"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { CurrencyCode } from "@/types/property";

export const CURRENCY_STORAGE_KEY = "chrishomes-currency";

const CURRENCY_CHANGE_EVENT = "chrishomes-currency-change";
const CURRENCY_CODES: readonly CurrencyCode[] = ["NGN", "USD", "GBP", "EUR"];

interface CurrencyContextValue {
  currency: CurrencyCode;
  setCurrency: (currency: CurrencyCode) => void;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

function isCurrencyCode(value: string | null): value is CurrencyCode {
  return value !== null && (CURRENCY_CODES as readonly string[]).includes(value);
}

function subscribeCurrency(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(CURRENCY_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CURRENCY_CHANGE_EVENT, callback);
  };
}

function readStoredCurrency(): CurrencyCode {
  try {
    const stored = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
    return isCurrencyCode(stored) ? stored : "NGN";
  } catch {
    return "NGN";
  }
}

const getServerCurrency = (): CurrencyCode => "NGN";

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const currency = useSyncExternalStore(
    subscribeCurrency,
    readStoredCurrency,
    getServerCurrency,
  );

  const setCurrency = useCallback((next: CurrencyCode) => {
    try {
      window.localStorage.setItem(CURRENCY_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures; the in-memory currency still works.
    }
    window.dispatchEvent(new Event(CURRENCY_CHANGE_EVENT));
  }, []);

  const value = useMemo(() => ({ currency, setCurrency }), [currency, setCurrency]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency(): CurrencyContextValue {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error("useCurrency must be used within a CurrencyProvider");
  }
  return context;
}
