import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant = "primary" | "verified" | "featured" | "neutral" | "outline";

const BASE_STYLES =
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold leading-5";

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  primary: "bg-primary-soft text-primary-soft-foreground",
  verified: "bg-primary text-primary-foreground",
  featured: "border border-featured/40 bg-featured/10 text-foreground",
  neutral: "bg-muted text-foreground",
  outline: "border border-border bg-transparent text-muted-foreground",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ variant = "neutral", className, ...props }: BadgeProps) {
  return <span className={cn(BASE_STYLES, VARIANT_STYLES[variant], className)} {...props} />;
}
