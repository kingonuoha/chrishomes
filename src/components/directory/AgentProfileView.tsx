import Link from "next/link";
import { ArrowLeft, Building2, FileText } from "lucide-react";
import type { AgentDetail, ApiResult } from "@/types/property";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { UpstreamErrorState } from "@/components/ui/upstream-error-state";
import { PropertyCard } from "@/components/property/PropertyCard";
import { AgentContactActions } from "./AgentContactActions";
import { AgentProfileHeader } from "./AgentProfileHeader";
import { BreadcrumbBar, type BreadcrumbBarItem } from "./BreadcrumbBar";
import { directoryCopy, type DirectoryKind } from "./directory-copy";

export interface AgentProfileViewProps {
  kind: DirectoryKind;
  result: ApiResult<AgentDetail>;
}

/** Shared `/agents/[slug]` and `/developers/[slug]` profile layout. */
export function AgentProfileView({ kind, result }: AgentProfileViewProps) {
  const copy = directoryCopy(kind);
  const crumbs: BreadcrumbBarItem[] = [
    { label: "Home", href: "/" },
    { label: copy.kind === "developers" ? "Property developers" : "Estate agents", href: copy.path },
  ];

  if (!result.ok) {
    return (
      <div className="bg-background">
        <BreadcrumbBar
          items={[...crumbs, { label: copy.profileFallbackTitle }]}
          backHref={copy.path}
          backLabel={copy.browseLabel}
        />
        <div className="container-page py-10 lg:py-14">
          <div className="mx-auto max-w-2xl space-y-6">
            <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
              {copy.profileFallbackTitle}
            </h1>
            <UpstreamErrorState
              failure={result}
              title={`We couldn’t load this ${copy.entity}`}
              description="The live company profile did not respond. Retry to load the profile again."
            />
            <Link href={copy.path} className={buttonStyles({ variant: "outline" })}>
              <ArrowLeft className="size-4" aria-hidden="true" />
              {copy.browseLabel}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const agent = result.data;
  const about = agent.about;
  const listings = agent.activeListings;

  return (
    <div className="bg-background">
      <BreadcrumbBar
        items={[...crumbs, { label: agent.name }]}
        backHref={copy.path}
        backLabel={copy.browseLabel}
      />

      <div className="container-page py-6 lg:py-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          <div className="flex min-w-0 flex-col gap-6">
            <AgentProfileHeader agent={agent} kind={kind} />

            <section
              aria-labelledby="agent-about-heading"
              className="rounded-xl border border-border bg-card p-4 shadow-sm lg:p-6"
            >
              <h2
                id="agent-about-heading"
                className="flex items-center gap-2.5 font-display text-lg font-bold text-foreground"
              >
                <FileText className="size-[18px] text-primary" aria-hidden="true" />
                {copy.aboutHeading}
              </h2>
              {about.length > 0 ? (
                <div className="mt-3 space-y-3 text-sm leading-[1.7] text-foreground lg:text-[15px]">
                  {about.map((paragraph, index) => (
                    <p key={index} className="whitespace-pre-line">
                      {paragraph}
                    </p>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  This {copy.entity} has not published a company description yet.
                </p>
              )}
            </section>

            <section aria-labelledby="agent-listings-heading">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h2
                  id="agent-listings-heading"
                  className="font-display text-xl font-bold text-foreground"
                >
                  {copy.listingsHeading}
                </h2>
                {agent.listingCountText ? (
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
                    <Building2 className="size-4" aria-hidden="true" />
                    {agent.listingCountText}
                  </span>
                ) : null}
              </div>

              {listings.length > 0 ? (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {listings.map((property, index) => (
                    <PropertyCard key={`${property.id}-${index}`} property={property} />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Building2}
                  title="No active listings right now"
                  description={copy.emptyListingsDescription}
                  action={
                    <Link href="/for-sale" className={buttonStyles({ variant: "primary" })}>
                      Browse properties for sale
                    </Link>
                  }
                  className="mt-4"
                />
              )}
            </section>
          </div>

          <aside className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-20">
            <AgentContactActions kind={kind} companyName={agent.name} />

            <Link
              href={copy.path}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3.5 text-sm font-semibold text-primary shadow-sm transition-colors hover:border-primary/40 hover:bg-muted"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              {copy.browseLabel}
            </Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
