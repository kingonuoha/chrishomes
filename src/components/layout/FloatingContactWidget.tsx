"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { hasAnyContactValue } from "@/config/site";
import { cn } from "@/lib/utils";
import { useMenuPopover } from "@/components/ui/use-menu-popover";
import { ContactConciergeCard } from "./ContactConciergeCard";

const PROPERTY_DETAIL_PATH = /-\d+$/;

/**
 * Collapsible bottom-right ChrisHomes support launcher.
 * Lifts above `MobilePropertyActions` on mobile property detail routes.
 */
export function FloatingContactWidget() {
  const pathname = usePathname() ?? "";
  const { open, setOpen, closeAndRestoreFocus, triggerRef, panelRef } = useMenuPopover();

  if (!hasAnyContactValue()) return null;

  const isPropertyDetail = PROPERTY_DETAIL_PATH.test(pathname);
  const bottomOffsetClass = isPropertyDetail ? "bottom-20 lg:bottom-6" : "bottom-5 lg:bottom-6";

  return (
    <div
      className={cn(
        "fixed right-4 z-50 flex flex-col items-end sm:right-6",
        bottomOffsetClass,
      )}
    >
      {open ? (
        <div
          id="chrishomes-contact-popover"
          ref={panelRef}
          role="dialog"
          aria-label="Contact ChrisHomes"
          className="mb-3 w-[min(calc(100vw-2rem),24rem)]"
        >
          <ContactConciergeCard onClose={closeAndRestoreFocus} className="shadow-2xl" />
        </div>
      ) : null}

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="chrishomes-contact-popover"
        className="inline-flex items-center gap-2.5 rounded-full bg-forest py-1.5 pl-1.5 pr-4 text-sm font-semibold text-forest-foreground shadow-lg ring-1 ring-forest-foreground/20 transition-transform hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Image
          src="/images/contact-avatar.jpg"
          alt=""
          width={36}
          height={36}
          className="size-9 shrink-0 rounded-full object-cover object-[50%_38%] ring-1 ring-forest-foreground/25"
        />
        <span>Need help?</span>
      </button>
    </div>
  );
}
