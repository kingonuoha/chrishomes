import Link from "next/link";
import { cn } from "@/lib/utils";
import { MARKET_METRIC_TABS } from "./metrics";

export interface MetricTabsProps {
  activeSlug: string;
  className?: string;
}

/** Horizontally scrollable metric pills; sticky beneath the site header. */
export function MetricTabs({ activeSlug, className }: MetricTabsProps) {
  return (
    <nav
      aria-label="Market trend metrics"
      className={cn(
        "sticky top-16 z-40 border-y border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/90",
        className,
      )}
    >
      <div className="container-page">
        <div className="flex snap-x gap-1 overflow-x-auto py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {MARKET_METRIC_TABS.map((tab) => {
            const active = tab.slug === activeSlug;

            return (
              <Link
                key={tab.slug}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-10 shrink-0 snap-start items-center whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold transition-colors",
                  active
                    ? "bg-primary-soft text-primary-soft-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
