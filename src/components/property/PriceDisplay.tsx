"use client";

import { useCurrency } from "@/components/layout/CurrencyProvider";
import { currencyNote, formatMoney } from "@/lib/currency";
import { cn } from "@/lib/utils";

export interface PriceDisplayProps {
  priceNgn: number | null | undefined;
  /** Upstream display string, used verbatim when no NGN amount was parsed. */
  fallbackDisplay?: string;
  pricePeriod?: string;
  className?: string;
  noteClassName?: string;
  periodClassName?: string;
}

/**
 * Currency-aware price. Server renders NGN; the client store swaps to the
 * selected display currency without hydration mismatches.
 */
export function PriceDisplay({
  priceNgn,
  fallbackDisplay,
  pricePeriod,
  className,
  noteClassName,
  periodClassName,
}: PriceDisplayProps) {
  const { currency } = useCurrency();
  const formatted =
    priceNgn === null || priceNgn === undefined
      ? fallbackDisplay || "Price not available"
      : formatMoney(priceNgn, currency);
  const note = priceNgn === null || priceNgn === undefined ? "" : currencyNote(currency);

  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
      <span className={cn("tnum font-bold leading-tight text-foreground", className)}>
        {formatted}
      </span>
      {pricePeriod ? (
        <span className={cn("text-xs font-medium text-muted-foreground", periodClassName)}>
          {pricePeriod}
        </span>
      ) : null}
      {note ? (
        <span className={cn("basis-full text-[11px] font-medium text-muted-foreground", noteClassName)}>
          {note}
        </span>
      ) : null}
    </span>
  );
}
