import Link from "next/link";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { LogoMark } from "./LogoMark";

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
      <LogoMark
        className={cn(
          "size-8 shrink-0 transition-transform group-hover:scale-[1.03]",
          isInverse ? "text-forest-foreground" : "text-primary",
        )}
      />
      <span
        className={cn(
          "font-display text-lg font-extrabold tracking-tight",
          isInverse ? "text-forest-foreground" : "text-foreground",
        )}
      >
        Chris
        <span className={isInverse ? "text-forest-foreground/75" : "text-primary"}>Homes</span>
      </span>
    </Link>
  );
}
