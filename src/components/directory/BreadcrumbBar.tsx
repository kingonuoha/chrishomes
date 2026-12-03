import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BreadcrumbBarItem {
  label: string;
  href?: string;
}

export interface BreadcrumbBarProps {
  items: BreadcrumbBarItem[];
  backHref?: string;
  backLabel?: string;
  className?: string;
}

/** Reference-style breadcrumb strip with an optional back link. */
export function BreadcrumbBar({ items, backHref, backLabel, className }: BreadcrumbBarProps) {
  return (
    <div className={cn("border-b border-border bg-card", className)}>
      <div className="container-page flex flex-wrap items-center justify-between gap-3 py-3">
        <nav aria-label="Breadcrumb" className="min-w-0">
          <ol className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted-foreground">
            {items.map((item, index) => {
              const isLast = index === items.length - 1;
              return (
                <li key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
                  {index > 0 ? (
                    <ChevronRight
                      className="size-3.5 shrink-0 text-muted-foreground/70"
                      aria-hidden="true"
                    />
                  ) : null}
                  {item.href && !isLast ? (
                    <Link href={item.href} className="truncate transition-colors hover:text-foreground">
                      {item.label}
                    </Link>
                  ) : (
                    <span
                      aria-current={isLast ? "page" : undefined}
                      className={cn("truncate", isLast && "font-semibold text-foreground")}
                    >
                      {item.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        {backHref && backLabel ? (
          <Link
            href={backHref}
            className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-primary transition-colors hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            {backLabel}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
