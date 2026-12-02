"use client";

import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { focusFirstMenuItem, handleMenuKeyDown, useMenuPopover } from "@/components/ui/use-menu-popover";

export interface MenuOption {
  value: string;
  label: string;
  icon?: LucideIcon;
  checked?: boolean;
  onSelect: () => void;
}

export interface MenuButtonProps {
  ariaLabel: string;
  options: MenuOption[];
  label?: string;
  icon?: LucideIcon;
  align?: "start" | "end";
  triggerClassName?: string;
  panelClassName?: string;
}

export function MenuButton({
  ariaLabel,
  options,
  label,
  icon: Icon,
  align = "end",
  triggerClassName,
  panelClassName,
}: MenuButtonProps) {
  const { open, setOpen, closeAndRestoreFocus, triggerRef, panelRef } = useMenuPopover();
  const focusFirstAfterOpen = useRef(false);

  useEffect(() => {
    if (!open || !focusFirstAfterOpen.current) return;
    focusFirstAfterOpen.current = false;
    focusFirstMenuItem(panelRef.current);
  }, [open, panelRef]);

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((previous) => !previous)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown") return;
          event.preventDefault();
          focusFirstAfterOpen.current = true;
          setOpen(true);
        }}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-lg text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          label ? "px-2.5" : "w-9 justify-center",
          open && "bg-muted text-foreground",
          triggerClassName,
        )}
      >
        {Icon ? <Icon className="size-[18px]" aria-hidden="true" /> : null}
        {label ? <span className="tabular-nums">{label}</span> : null}
        {label ? (
          <ChevronDown
            className={cn("size-3.5 transition-transform", open && "rotate-180")}
            aria-hidden="true"
          />
        ) : null}
      </button>

      {open ? (
        <div
          ref={panelRef}
          role="menu"
          aria-label={ariaLabel}
          onKeyDown={handleMenuKeyDown}
          className={cn(
            "absolute top-full z-50 mt-2 min-w-48 rounded-xl border border-border bg-card p-1.5 shadow-popover",
            align === "end" ? "right-0" : "left-0",
            panelClassName,
          )}
        >
          {options.map((option) => {
            const OptionIcon = option.icon;

            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={option.checked ?? false}
                onClick={() => {
                  option.onSelect();
                  closeAndRestoreFocus();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
              >
                {OptionIcon ? (
                  <OptionIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                ) : null}
                <span className="flex-1">{option.label}</span>
                {option.checked ? (
                  <Check className="size-4 text-primary" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
