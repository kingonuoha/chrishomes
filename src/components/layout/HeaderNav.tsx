"use client";

import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import {
  focusFirstMenuItem,
  handleMenuKeyDown,
  useMenuPopover,
} from "@/components/ui/use-menu-popover";
import { primaryNav, type NavigationItem } from "./nav";

interface HeaderNavMenuProps {
  item: NavigationItem;
}

function HeaderNavMenu({ item }: HeaderNavMenuProps) {
  const { open, setOpen, close, triggerRef, panelRef } = useMenuPopover();
  const focusFirstAfterOpen = useRef(false);

  useEffect(() => {
    if (!open || !focusFirstAfterOpen.current) return;
    focusFirstAfterOpen.current = false;
    focusFirstMenuItem(panelRef.current);
  }, [open, panelRef]);

  if (!item.sections) return null;

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((previous) => !previous)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown") return;
          event.preventDefault();
          focusFirstAfterOpen.current = true;
          setOpen(true);
        }}
        className={cn(
          "inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-sm font-medium transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          open ? "bg-muted text-foreground" : "text-muted-foreground",
        )}
      >
        {item.label}
        <ChevronDown
          className={cn("size-3.5 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          ref={panelRef}
          role="menu"
          aria-label={item.label}
          onKeyDown={handleMenuKeyDown}
          className="absolute left-0 top-full z-50 mt-2 w-72 rounded-xl border border-border bg-card p-1.5 shadow-popover"
        >
          {item.sections.map((section, sectionIndex) => (
            <div key={section.label ?? `section-${sectionIndex}`}>
              {sectionIndex > 0 ? <div className="my-1.5 h-px bg-border" aria-hidden="true" /> : null}
              {section.label ? (
                <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                  {section.label}
                </p>
              ) : null}
              {section.links.map((link) => {
                const LinkIcon = link.icon;

                return (
                  <Link
                    key={link.href + link.label}
                    href={link.href}
                    role="menuitem"
                    onClick={close}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground/85 transition-colors hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:outline-none"
                  >
                    {LinkIcon ? (
                      <LinkIcon className="size-[18px] text-muted-foreground" aria-hidden="true" />
                    ) : null}
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}

          {item.viewAll ? (
            <>
              <div className="my-1.5 h-px bg-border" aria-hidden="true" />
              <Link
                href={item.viewAll.href}
                role="menuitem"
                onClick={close}
                className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-primary-soft-foreground transition-colors hover:bg-primary-soft focus-visible:bg-primary-soft focus-visible:outline-none"
              >
                <span>{item.viewAll.label}</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function HeaderNav({ className }: { className?: string }) {
  return (
    <nav aria-label="Primary" className={cn("items-center gap-0.5", className)}>
      {primaryNav.map((item) =>
        item.sections ? (
          <HeaderNavMenu key={item.label} item={item} />
        ) : (
          <Link
            key={item.label}
            href={item.href}
            className="inline-flex h-9 items-center rounded-lg px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {item.label}
          </Link>
        ),
      )}
    </nav>
  );
}
