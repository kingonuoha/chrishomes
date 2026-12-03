import type { ListingSearchParams } from "@/types/property";
import { NumberedPagination } from "@/components/ui/numbered-pagination";
import { searchHref } from "./search-params";

export interface PaginationProps {
  base: ListingSearchParams;
  currentPage: number;
  totalPages: number;
  className?: string;
}

export function Pagination({ base, currentPage, totalPages, className }: PaginationProps) {
  return (
    <NumberedPagination
      currentPage={currentPage}
      totalPages={totalPages}
      buildHref={(page) => searchHref(base, { page: page === 1 ? null : page })}
      className={className}
    />
  );
}
