import Link from "next/link";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

export interface SiteLogoProps {
  className?: string;
  tone?: "default" | "inverse";
}

export function SiteLogo({ className, tone = "default" }: SiteLogoProps) {
  const isInverse = tone === "inverse";

  return (
    <Link
      href="/"
      aria-label={`${siteConfig.name} home`}
      className={cn(
        "group inline-flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <span
        className={cn(
          "grid size-9 place-items-center rounded-xl ring-1 transition-colors",
          isInverse
            ? "bg-forest-foreground/10 text-forest-foreground ring-forest-foreground/20"
            : "bg-primary-soft text-primary-soft-foreground ring-primary/20",
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-5"
          aria-hidden="true"
        >
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
          <path d="M9.75 21v-5.5h4.5V21" />
        </svg>
      </span>
      <span
        className={cn(
          "font-display text-lg font-extrabold tracking-tight",
          isInverse ? "text-forest-foreground" : "text-foreground",
        )}
      >
        Chris
        <span className={isInverse ? "text-forest-foreground/70" : "text-primary"}>Homes</span>
      </span>
    </Link>
  );
}
