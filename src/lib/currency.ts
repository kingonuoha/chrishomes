import type { CurrencyCode } from "@/types/property";

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  NGN: "₦",
  USD: "$",
  GBP: "£",
  EUR: "€",
};

export const CURRENCY_NAMES: Record<CurrencyCode, string> = {
  NGN: "Nigerian Naira",
  USD: "US Dollar",
  GBP: "Pound Sterling",
  EUR: "Euro",
};

/**
 * Indicative, static conversion rates with NGN as the base currency.
 * These are display-only estimates — they are not live FX rates.
 */
export const CONVERSION_RATES: Record<CurrencyCode, number> = {
  NGN: 1,
  USD: 1 / 1550,
  GBP: 1 / 1950,
  EUR: 1 / 1680,
};

export const RATE_AS_OF = "2026-12-02";

export interface CurrencyOption {
  code: CurrencyCode;
  symbol: string;
  name: string;
  label: string;
}

export const CURRENCY_OPTIONS: readonly CurrencyOption[] = (
  Object.keys(CONVERSION_RATES) as CurrencyCode[]
).map((code) => ({
  code,
  symbol: CURRENCY_SYMBOLS[code],
  name: CURRENCY_NAMES[code],
  label: `${CURRENCY_SYMBOLS[code]} · ${code}`,
}));

export function convertFromNgn(amountNgn: number, currency: CurrencyCode): number {
  if (!Number.isFinite(amountNgn)) return 0;
  return amountNgn * CONVERSION_RATES[currency];
}

/**
 * Format an NGN amount in the selected display currency.
 * Returns `"not available"` when the listing has no price.
 */
export function formatMoney(
  amountNgn: number | null | undefined,
  currency: CurrencyCode = "NGN",
): string {
  if (amountNgn == null || !Number.isFinite(amountNgn)) return "not available";

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(convertFromNgn(amountNgn, currency));
}

/** "" for NGN; a short disclosure for indicative foreign-currency amounts. */
export function currencyNote(currency: CurrencyCode): string {
  return currency === "NGN" ? "" : "Indicative conversion";
}
