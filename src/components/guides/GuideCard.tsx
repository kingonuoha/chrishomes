import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import type { AreaGuideSummary } from "@/types/property";
import { cn } from "@/lib/utils";
import { RemoteImage } from "@/components/ui/remote-image";

export interface GuideCardProps {
  guide: AreaGuideSummary;
  priority?: boolean;
  className?: string;
}

function guideHref(guide: AreaGuideSummary): string {
  return guide.href.startsWith("/area-guides") ? guide.href : "/area-guides";
}

/** Area-guide card: unmodified upstream image, state label, name, excerpt. */
export function GuideCard({ guide, priority = false, className }: GuideCardProps) {
  return (
    <article
      className={cn(
        "group overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-shadow hover:shadow-md",
        className,
      )}
    >
      <Link
        href={guideHref(guide)}
        className="flex h-full flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-muted">
          <RemoteImage
            src={guide.imageUrl}
            alt={`${guide.name} area guide`}
            priority={priority}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            fallback={
              <span className="grid h-full w-full place-items-center bg-muted text-muted-foreground">
                <MapPin className="size-7" aria-hidden="true" />
              </span>
            }
          />
        </div>

        <div className="flex flex-1 flex-col p-4">
          {guide.state ? (
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
              {guide.state}
            </p>
          ) : null}
          <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-foreground">
            {guide.name}
          </h3>
          {guide.excerpt ? (
            <p className="mt-1.5 line-clamp-2 text-[13px] leading-[1.6] text-muted-foreground">
              {guide.excerpt}
            </p>
          ) : null}
          <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-[13px] font-semibold text-primary">
            View guide
            <ArrowRight
              className="size-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </Link>
    </article>
  );
}
