import Link from "next/link";
import { Compass, MapPin, Sparkles } from "lucide-react";
import type { ApiFailure, AreaGuideSummary } from "@/types/property";
import { getAreaGuidesIndex } from "@/lib/npc/parsers/area-guides";
import { mediaProxyPath } from "@/lib/npc/media";
import { UpstreamErrorState } from "@/components/ui/upstream-error-state";
import { AreaGuidesExplorer } from "./AreaGuidesExplorer";

interface GlanceRow {
  value: string;
  label: string;
}

function glanceRows(guides: readonly AreaGuideSummary[]): GlanceRow[] {
  const states = new Set(guides.map((guide) => guide.state).filter(Boolean));

  return [
    { value: guides.length.toLocaleString("en-NG"), label: "Areas covered" },
    { value: states.size.toLocaleString("en-NG"), label: "States represented" },
    { value: "Live", label: "Guide notes from current listings" },
    { value: "Free", label: "Read every guide without an account" },
  ];
}

function GuidesHero({ guides }: { guides: readonly AreaGuideSummary[] }) {
  return (
    <section className="border-b border-border bg-card">
      <div className="container-page py-10 lg:py-14">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-center">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
              Area guides
            </p>
            <h1 className="mt-2 max-w-3xl font-display text-[2rem] font-bold leading-[1.06] tracking-[-0.025em] text-foreground sm:text-[2.5rem] lg:text-[3.25rem]">
              Find your way around Nigeria, neighbourhood by neighbourhood.
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-[1.7] text-muted-foreground lg:text-base">
              What an area is really like — the streets, estates, schools, and daily rhythm — before
              you shortlist a home. Guides are editorial notes on places with live ChrisHomes
              listings.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-background p-5 shadow-sm lg:p-6">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              <Compass className="size-3.5 text-primary" aria-hidden="true" />
              At a glance
            </p>
            <dl className="mt-4 space-y-3">
              {glanceRows(guides).map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-4 border-b border-border pb-3 last:border-b-0 last:pb-0">
                  <dt className="text-[13px] text-muted-foreground">{row.label}</dt>
                  <dd className="text-lg font-bold tabular-nums text-foreground">{row.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}

function GuidesError({ failure }: { failure: ApiFailure }) {
  return (
    <div className="bg-background">
      <GuidesHero guides={[]} />
      <div className="container-page py-10">
        <UpstreamErrorState
          failure={failure}
          title="We couldn’t load the area guides"
          description="The live area-guides feed did not respond. Retry to load neighbourhood guides."
        />
      </div>
    </div>
  );
}

export async function AreaGuidesIndexView() {
  const result = await getAreaGuidesIndex();

  if (!result.ok) {
    return <GuidesError failure={result} />;
  }

  const guides: AreaGuideSummary[] = result.data.map((guide) => ({
    ...guide,
    imageUrl: mediaProxyPath(guide.imageUrl),
  }));

  return (
    <div className="bg-background">
      <GuidesHero guides={guides} />

      <div className="container-page py-8 lg:py-10">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              All area guides
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Search by area, city, or state. Filtering happens instantly on this page.
            </p>
          </div>
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
            {guides.length > 0
              ? `${guides.length} guides from live listings`
              : "No guides published yet"}
          </p>
        </div>

        <AreaGuidesExplorer guides={guides} />

        <div className="mt-10 flex flex-col gap-3 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-soft-foreground">
              <MapPin className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-foreground">Not sure where to start?</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Browse live listings, or compare median asking prices first.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/for-sale"
              className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted"
            >
              Properties for sale
            </Link>
            <Link
              href="/market-trends"
              className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted"
            >
              Market trends
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
