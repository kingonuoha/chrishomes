import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ListingSearchParams } from "@/types/property";
import { cn } from "@/lib/utils";
import { searchHref } from "./search-params";

export interface PaginationProps {
  base: ListingSearchParams;
  currentPage: number;
  totalPages: number;
  className?: string;
}

function pageItems(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const pages = new Set<number>([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);

  const items: Array<number | "ellipsis"> = [];
  sorted.forEach((page, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && page - previous > 1) {
      items.push("ellipsis");
    }
    items.push(page);
  });
  return items;
}

export function Pagination({ base, currentPage, totalPages, className }: PaginationProps) {
  if (totalPages <= 1) return null;

  const items = pageItems(currentPage, totalPages);
  const previousPage = currentPage > 1 ? currentPage - 1 : null;
  const nextPage = currentPage < totalPages ? currentPage + 1 : null;

  return (
    <nav aria-label="Pagination" className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {previousPage ? (
        <Link
          href={searchHref(base, { page: previousPage === 1 ? null : previousPage })}
          rel="prev"
          aria-label="Previous page"
          className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary/40 hover:bg-muted"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground opacity-50"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </span>
      )}

      {items.map((item, index) =>
        item === "ellipsis" ? (
          <span
            key={`ellipsis-${index}`}
            className="inline-flex size-9 items-center justify-center text-sm text-muted-foreground"
            aria-hidden="true"
          >
            …
          </span>
        ) : (
          <Link
            key={item}
            href={searchHref(base, { page: item === 1 ? null : item })}
            aria-current={item === currentPage ? "page" : undefined}
            aria-label={`Page ${item}`}
            className={cn(
              "tnum inline-flex size-9 items-center justify-center rounded-full border text-sm font-semibold transition-colors",
              item === currentPage
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-muted",
            )}
          >
            {item}
          </Link>
        ),
      )}

      {nextPage ? (
        <Link
          href={searchHref(base, { page: nextPage })}
          rel="next"
          aria-label="Next page"
          className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary/40 hover:bg-muted"
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className="inline-flex size-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground opacity-50"
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </span>
      )}
    </nav>
  );
}
