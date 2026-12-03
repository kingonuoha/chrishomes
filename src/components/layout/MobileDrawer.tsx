"use client";

import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  Heart,
  Menu,
  Monitor,
  Moon,
  Sun,
  X,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { buttonStyles } from "@/components/ui/button";
import { useIsClient } from "@/components/ui/use-is-client";
import { useModal } from "@/components/ui/use-modal";
import { siteConfig } from "@/config/site";
import { CURRENCY_OPTIONS } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { useCurrency } from "./CurrencyProvider";
import { primaryNav } from "./nav";
import { useSaved } from "./SavedProvider";
import { SiteLogo } from "./SiteLogo";
import { THEME_OPTIONS, useTheme, type ThemeMode } from "./ThemeProvider";

const THEME_ICONS: Record<ThemeMode, LucideIcon> = {
  system: Monitor,
  light: Sun,
  dark: Moon,
};

function sectionSlug(label: string): string {
  return label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

export function MobileDrawer() {
  const [open, setOpen] = useState(false);
  const isClient = useIsClient();
  const [openSection, setOpenSection] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const baseId = useId();

  const { currency, setCurrency } = useCurrency();
  const { theme, setTheme } = useTheme();
  const { count } = useSaved();

  const closeDrawer = useCallback(() => setOpen(false), []);

  useModal(open, closeDrawer, panelRef);

  const drawer = (
    <div
      className={cn(
        "fixed inset-0 z-[90] overflow-hidden xl:hidden",
        open ? "pointer-events-auto" : "pointer-events-none",
      )}
      aria-hidden={!open}
    >
      <div
        className={cn(
          "absolute inset-0 bg-black/50 transition-opacity duration-300",
          open ? "opacity-100" : "opacity-0",
        )}
        onClick={closeDrawer}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        id="mobile-navigation"
        role="dialog"
        aria-modal="true"
        aria-label="Site navigation"
        tabIndex={-1}
        inert={!open}
        className={cn(
          "absolute inset-y-0 right-0 flex w-full max-w-sm flex-col border-l border-border bg-card text-foreground shadow-2xl transition-transform duration-300 ease-out focus-visible:outline-none",
          open ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
          <SiteLogo />
          <button
            type="button"
            onClick={closeDrawer}
            className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-5" aria-hidden="true" />
            <span className="sr-only">Close navigation</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
          <nav aria-label="Mobile" className="mt-1">
            {primaryNav.map((item) => {
              const panelId = `${baseId}-${sectionSlug(item.label)}`;

              if (!item.sections) {
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={closeDrawer}
                    className="flex items-center justify-between gap-2 border-b border-border/70 py-3 text-sm font-semibold text-foreground"
                  >
                    {item.label}
                    <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
                  </Link>
                );
              }

              const isOpen = openSection === item.label;

              return (
                <div key={item.label} className="border-b border-border/70">
                  <button
                    type="button"
                    onClick={() => setOpenSection(isOpen ? null : item.label)}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    className="flex w-full items-center justify-between gap-2 py-3 text-left text-sm font-semibold text-foreground"
                  >
                    {item.label}
                    <ChevronDown
                      className={cn(
                        "size-4 text-muted-foreground transition-transform",
                        isOpen && "rotate-180",
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  {isOpen ? (
                    <div id={panelId} className="pb-3">
                      {item.sections.map((section, sectionIndex) => (
                        <div key={section.label ?? `section-${sectionIndex}`}>
                          {section.label ? (
                            <p className="px-3 pb-1 pt-1 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                              {section.label}
                            </p>
                          ) : null}
                          {section.links.map((link) => (
                            <Link
                              key={link.href + link.label}
                              href={link.href}
                              onClick={closeDrawer}
                              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground/85 transition-colors hover:bg-muted hover:text-foreground"
                            >
                              {link.label}
                            </Link>
                          ))}
                        </div>
                      ))}

                      {item.viewAll ? (
                        <Link
                          href={item.viewAll.href}
                          onClick={closeDrawer}
                          className="mt-1 flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-primary"
                        >
                          {item.viewAll.label}
                          <ChevronRight className="size-4" aria-hidden="true" />
                        </Link>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </nav>

          <div className="mt-6 space-y-5 rounded-xl border border-border bg-background p-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Currency
              </p>
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {CURRENCY_OPTIONS.map((option) => {
                  const active = option.code === currency;

                  return (
                    <button
                      key={option.code}
                      type="button"
                      onClick={() => setCurrency(option.code)}
                      aria-pressed={active}
                      className={cn(
                        "flex h-11 flex-col items-center justify-center rounded-lg border text-xs font-semibold transition-colors",
                        active
                          ? "border-primary bg-primary-soft text-primary-soft-foreground"
                          : "border-border bg-card text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {option.symbol}
                      <span className="text-[10px] font-medium">{option.code}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                Theme
              </p>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {THEME_OPTIONS.map((option) => {
                  const ThemeIcon = THEME_ICONS[option.value];
                  const active = option.value === theme;

                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setTheme(option.value)}
                      aria-pressed={active}
                      className={cn(
                        "flex h-11 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors",
                        active
                          ? "border-primary bg-primary-soft text-primary-soft-foreground"
                          : "border-border bg-card text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <ThemeIcon className="size-4" aria-hidden="true" />
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <Link
            href="/saved"
            onClick={closeDrawer}
            className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm font-semibold text-foreground"
          >
            <span className="flex items-center gap-2">
              <Heart className="size-4 text-muted-foreground" aria-hidden="true" />
              Saved properties
            </span>
            <span className="tabular-nums text-muted-foreground">{count}</span>
          </Link>

          <Link
            href="/post-property"
            onClick={closeDrawer}
            className={buttonStyles({ size: "md", className: "mt-3 w-full" })}
          >
            Post Property
          </Link>

          <p className="mt-5 text-center text-xs text-muted-foreground">{siteConfig.tagline}</p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={open}
        aria-controls="mobile-navigation"
        className="grid size-9 place-items-center rounded-lg text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring xl:hidden"
      >
        <Menu className="size-5" aria-hidden="true" />
      </button>

      {isClient ? createPortal(drawer, document.body) : null}
    </>
  );
}
