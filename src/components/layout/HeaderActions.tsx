"use client";

import Link from "next/link";
import { Heart, Moon, Sun } from "lucide-react";
import { CURRENCY_OPTIONS, CURRENCY_SYMBOLS } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { useCurrency } from "./CurrencyProvider";
import { MenuButton } from "./MenuButton";
import { useSaved } from "./SavedProvider";
import { THEME_OPTIONS, useTheme } from "./ThemeProvider";

export function HeaderActions() {
  const { currency, setCurrency } = useCurrency();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const { count } = useSaved();

  const ThemeIcon = resolvedTheme === "dark" ? Sun : Moon;

  return (
    <>
      <div className="hidden md:block">
        <MenuButton
          ariaLabel="Display currency"
          label={`${CURRENCY_SYMBOLS[currency]} · ${currency}`}
          options={CURRENCY_OPTIONS.map((option) => ({
            value: option.code,
            label: option.label,
            checked: option.code === currency,
            onSelect: () => setCurrency(option.code),
          }))}
        />
      </div>

      <div className="hidden md:block">
        <MenuButton
          ariaLabel="Colour theme"
          icon={ThemeIcon}
          options={THEME_OPTIONS.map((option) => ({
            value: option.value,
            label: option.label,
            checked: option.value === theme,
            onSelect: () => setTheme(option.value),
          }))}
        />
      </div>

      <Link
        href="/saved"
        aria-label={count > 0 ? `Saved properties (${count})` : "Saved properties"}
        className={cn(
          "relative inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        )}
      >
        <Heart className="size-[18px]" aria-hidden="true" />
        {count > 0 ? (
          <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold leading-4 text-primary-foreground">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </Link>
    </>
  );
}
