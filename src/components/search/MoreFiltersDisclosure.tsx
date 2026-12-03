"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { ListingSearchParams } from "@/types/property";
import type { PropertyTypeOption } from "./property-types";
import { cn } from "@/lib/utils";
import { SearchFilters } from "./SearchFilters";

export interface MoreFiltersDisclosureProps {
  base: ListingSearchParams;
  typeOptions: readonly PropertyTypeOption[];
}

export function MoreFiltersDisclosure({ base, typeOptions }: MoreFiltersDisclosureProps) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary-soft-foreground transition-colors hover:underline"
      >
        {open ? "Fewer filters" : "More filters"}
        <ChevronDown
          className={cn("size-3.5 transition-transform", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>
      {open ? <SearchFilters base={base} typeOptions={typeOptions} variant="inline" className="mt-3" /> : null}
    </div>
  );
}
