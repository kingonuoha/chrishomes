import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export interface PopularSearch {
  label: string;
  href: string;
}

/** Curated links from the ChrisHomes location taxonomy — no fake user history. */
export const POPULAR_SEARCHES: readonly PopularSearch[] = [
  { label: "Lekki, Lagos", href: "/for-sale/lagos/lekki" },
  { label: "Ikoyi, Lagos", href: "/for-sale/lagos/ikoyi" },
  { label: "Victoria Island, Lagos", href: "/for-sale/lagos/victoria-island" },
  { label: "Ikeja, Lagos", href: "/for-sale/lagos/ikeja" },
  { label: "Ajah, Lagos", href: "/for-sale/lagos/ajah" },
  { label: "Maitama, Abuja", href: "/for-sale/abuja/maitama" },
  { label: "Wuse, Abuja", href: "/for-sale/abuja/wuse" },
  { label: "Gwarinpa, Abuja", href: "/for-sale/abuja/gwarinpa" },
  { label: "Port Harcourt, Rivers", href: "/for-sale/rivers/port-harcourt" },
  { label: "Ibadan, Oyo", href: "/for-sale/oyo/ibadan" },
  { label: "Abeokuta, Ogun", href: "/for-sale/ogun/abeokuta" },
  { label: "Enugu", href: "/for-sale/enugu" },
];

export function PopularSearches() {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        Popular searches
      </span>
      <div className="flex flex-wrap gap-1.5">
        {POPULAR_SEARCHES.map((search) => (
          <Link
            key={search.href}
            href={search.href}
            className="inline-flex h-8 items-center gap-1 rounded-full border border-border bg-card px-3.5 text-[13px] font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-muted"
          >
            {search.label}
            <ArrowUpRight className="size-3 text-muted-foreground" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </div>
  );
}
