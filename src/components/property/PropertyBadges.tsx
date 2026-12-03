import { BadgeCheck, Gem, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export interface PropertyBadgesProps {
  badges: string[];
  max?: number;
}

const VERIFIED = new Set(["verified photos", "verified agent", "verified developer", "verified company"]);

/** Maps upstream listing badges onto the ChrisHomes badge palette. */
export function PropertyBadges({ badges, max = 2 }: PropertyBadgesProps) {
  const seen = new Set<string>();
  const visible = badges
    .map((badge) => badge.trim())
    .filter((badge) => {
      const key = badge.toLowerCase();
      if (!badge || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, max);

  if (visible.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5">
      {visible.map((badge) => {
        const key = badge.toLowerCase();
        if (key === "premium plus") {
          return (
            <Badge key={key} variant="featured">
              <Gem className="size-3" aria-hidden="true" />
              Premium Plus
            </Badge>
          );
        }
        if (key === "premium" || key === "featured") {
          return (
            <Badge key={key} variant="featured">
              <Sparkles className="size-3" aria-hidden="true" />
              {key === "featured" ? "Featured" : "Premium"}
            </Badge>
          );
        }
        if (VERIFIED.has(key)) {
          return (
            <Badge key={key} variant="primary">
              <BadgeCheck className="size-3" aria-hidden="true" />
              {badge}
            </Badge>
          );
        }
        return (
          <Badge key={key} variant="neutral">
            {badge}
          </Badge>
        );
      })}
    </div>
  );
}
