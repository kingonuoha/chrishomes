import Link from "next/link";
import { ArrowRight, ChartColumn, MapPin } from "lucide-react";
import type { HomepageData } from "@/types/property";
import { findState } from "@/lib/npc/locations";

export interface PopularStatesProps {
  states: HomepageData["popularStates"];
}

export function PopularStates({ states }: PopularStatesProps) {
  if (states.length === 0) return null;

  type StateCard = (typeof states)[number] & { countLabel?: string };

  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-3">
      {states.slice(0, 6).map((state) => {
        const card = state as StateCard;
        const region = findState(state.slug)?.region;
        return (
          <Link
            key={state.slug}
            href={state.href}
            className="group flex h-full flex-col justify-between gap-6 rounded-lg border border-border bg-card p-6 transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <span>
              <span className="block text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
                {region ?? "Nigeria"}
              </span>
              <span className="mt-1.5 block font-display text-2xl font-bold text-foreground sm:text-[2rem]">
                {state.name}
              </span>
            </span>
            <span className="flex flex-col items-start gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
              <span>
                {card.countLabel ? (
                  <span className="tnum block text-2xl font-bold leading-tight text-foreground sm:text-[1.75rem]">
                    {card.countLabel}
                  </span>
                ) : null}
                <span className="block text-[13px] text-muted-foreground">
                  properties for sale &amp; rent
                </span>
                {state.localities.length > 0 ? (
                  <span className="mt-0.5 flex items-center gap-1 text-[13px] text-muted-foreground">
                    <MapPin className="size-3.5" aria-hidden="true" />
                    {state.localities
                      .slice(0, 3)
                      .map((locality) => locality.name)
                      .join(" · ")}
                  </span>
                ) : null}
              </span>
              <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-primary">
                Explore
                <ArrowRight
                  className="size-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}

export function MarketReportStrip() {
  return (
    <Link
      href="/market-reports"
      className="group flex flex-col gap-4 rounded-lg border border-border bg-card p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:flex-row sm:items-center sm:justify-between"
    >
      <span className="flex min-w-0 items-center gap-4">
        <span className="hidden size-9 shrink-0 items-center justify-center rounded-full bg-muted text-primary-soft-foreground sm:flex">
          <ChartColumn className="size-4" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
            New · Market report
          </span>
          <span className="mt-0.5 block text-base font-bold text-foreground lg:text-lg">
            Nigeria Property Market Report
          </span>
          <span className="mt-0.5 block text-[13px] text-muted-foreground">
            Median asking prices from live ChrisHomes listings, tracked across states and cities.
          </span>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-primary">
        <span className="hidden sm:inline">Read the report</span>
        <ArrowRight
          className="size-4 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </span>
    </Link>
  );
}
