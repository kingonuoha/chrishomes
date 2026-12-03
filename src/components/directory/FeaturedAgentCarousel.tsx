"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { AgentSummary } from "@/types/property";
import { cn } from "@/lib/utils";
import { RemoteImage } from "@/components/ui/remote-image";
import { initialsOf } from "@/components/property/AgentInline";
import { directoryCopy, profileHref, type DirectoryKind } from "./directory-copy";

export interface FeaturedAgentCarouselProps {
  agents: AgentSummary[];
  kind: DirectoryKind;
  className?: string;
}

/**
 * Featured companies strip from the reference: a native horizontal scroller of
 * logo cards with circular prev/next controls that disable at each edge.
 */
export function FeaturedAgentCarousel({ agents, kind, className }: FeaturedAgentCarouselProps) {
  const copy = directoryCopy(kind);
  const headingId = useId();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const update = useCallback(() => {
    const element = scrollerRef.current;
    if (!element) return;
    setAtStart(element.scrollLeft <= 1);
    setAtEnd(Math.ceil(element.scrollLeft + element.clientWidth) >= element.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const element = scrollerRef.current;
    if (!element) return;

    update();
    element.addEventListener("scroll", update, { passive: true });

    const observer = new ResizeObserver(update);
    observer.observe(element);

    return () => {
      element.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [update]);

  if (agents.length === 0) return null;

  const scrollStrip = (direction: 1 | -1) => {
    scrollerRef.current?.scrollBy({ left: direction * 320, behavior: "smooth" });
  };

  return (
    <section aria-labelledby={headingId} className={cn("min-w-0", className)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="font-display text-[15px] font-bold text-foreground lg:text-lg">
            {copy.featuredHeading}
          </h2>
          <p className="mt-0.5 hidden text-[13px] text-muted-foreground lg:block">
            {copy.featuredSubheading}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollStrip(-1)}
            disabled={atStart}
            aria-label={`Scroll ${copy.featuredHeading.toLowerCase()} left`}
            className="grid size-8 place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary/40 hover:bg-muted disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollStrip(1)}
            disabled={atEnd}
            aria-label={`Scroll ${copy.featuredHeading.toLowerCase()} right`}
            className="grid size-8 place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary/40 hover:bg-muted disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="relative mt-3.5">
        <div
          ref={scrollerRef}
          tabIndex={0}
          role="group"
          aria-label={`${copy.featuredHeading} carousel — scroll horizontally`}
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {agents.map((agent) => (
            <Link
              key={`${agent.id}-${agent.slug}`}
              href={profileHref(kind, agent.slug)}
              className="group flex w-[104px] shrink-0 snap-start flex-col items-center gap-2 rounded-lg p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="grid aspect-square w-full place-items-center overflow-hidden rounded-lg border border-border bg-card p-2.5 transition-colors group-hover:border-primary/40">
                <RemoteImage
                  src={agent.logoUrl}
                  alt=""
                  className="max-h-full max-w-full object-contain"
                  fallback={
                    <span className="grid size-full place-items-center rounded-md bg-primary-soft text-base font-bold text-primary-soft-foreground">
                      {initialsOf(agent.name)}
                    </span>
                  }
                />
              </span>
              <span
                className="w-full truncate text-center text-[13px] font-medium text-foreground"
                title={agent.name}
              >
                {agent.name}
              </span>
            </Link>
          ))}
        </div>

        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 w-8 bg-linear-to-r from-background to-transparent transition-opacity",
            atStart && "opacity-0",
          )}
        />
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l from-background to-transparent transition-opacity",
            atEnd && "opacity-0",
          )}
        />
      </div>
    </section>
  );
}
