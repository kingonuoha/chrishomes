"use client";

import { Loader2, MapPin } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { LocationSuggestion } from "@/types/property";
import { cn } from "@/lib/utils";
import {
  fetchLocationSuggestions,
  locationDisplayName,
} from "./location-lookup";

export interface LocationAutocompleteProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSelect: (suggestion: LocationSuggestion | null) => void;
  placeholder?: string;
  inputClassName?: string;
  className?: string;
  /** Renders the label above the input instead of screen-reader-only. */
  showLabel?: boolean;
}

/**
 * Accessible location combobox backed by `/api/locations/autocomplete`.
 * Keyboard: ↑/↓ to move, Enter to select, Escape to close.
 */
export function LocationAutocomplete({
  label,
  value,
  onChange,
  onSelect,
  placeholder = "State, locality or area",
  inputClassName,
  className,
  showLabel = false,
}: LocationAutocompleteProps) {
  const listId = useId();
  const [results, setResults] = useState<{ query: string; items: LocationSuggestion[] }>({
    query: "",
    items: [],
  });
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const skipFetch = useRef(false);

  const queryText = value.trim();
  const suggestions = results.query === queryText ? results.items : [];
  const loading = queryText.length >= 2 && results.query !== queryText;

  useEffect(() => {
    if (skipFetch.current) {
      skipFetch.current = false;
      return;
    }

    const query = value.trim();
    if (query.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetchLocationSuggestions(query, controller.signal)
        .then((next) => {
          setResults({ query, items: next });
          setActiveIndex(-1);
          setOpen(next.length > 0);
        })
        .catch(() => {
          setResults({ query, items: [] });
        });
    }, 180);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [value]);

  const select = (suggestion: LocationSuggestion) => {
    skipFetch.current = true;
    onChange(locationDisplayName(suggestion));
    onSelect(suggestion);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (!open || suggestions.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => (current <= 0 ? suggestions.length - 1 : current - 1));
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      const suggestion = suggestions[activeIndex];
      if (suggestion) select(suggestion);
    }
  };

  return (
    <div className={cn("relative", className)}>
      <label
        className={
          showLabel
            ? "mb-1 block text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground"
            : "sr-only"
        }
        htmlFor={`${listId}-input`}
      >
        {label}
      </label>
      <div className="relative">
        <MapPin
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <input
          id={`${listId}-input`}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined
          }
          autoComplete="off"
          spellCheck={false}
          value={value}
          placeholder={placeholder}
          onChange={(event) => {
            onChange(event.target.value);
            onSelect(null);
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (suggestions.length > 0) setOpen(true);
          }}
          onBlur={() => {
            window.setTimeout(() => setOpen(false), 120);
          }}
          className={cn(
            "h-11 w-full rounded-lg border border-border bg-card pl-9 pr-9 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30",
            inputClassName,
          )}
        />
        {loading ? (
          <Loader2
            className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground"
            aria-hidden="true"
          />
        ) : null}
      </div>

      {open ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={`${label} suggestions`}
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-72 overflow-y-auto rounded-lg border border-border bg-card p-1 shadow-popover"
        >
          {suggestions.map((suggestion, index) => (
            <li key={`${suggestion.type}:${suggestion.stateSlug}:${suggestion.slug}`}>
              <button
                id={`${listId}-option-${index}`}
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => select(suggestion)}
                onMouseEnter={() => setActiveIndex(index)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors",
                  index === activeIndex
                    ? "bg-primary-soft text-primary-soft-foreground"
                    : "text-foreground hover:bg-muted",
                )}
              >
                <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{suggestion.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {suggestion.type === "state" ? "State" : suggestion.stateName}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
