import Link from "next/link";
import { Building2 } from "lucide-react";
import type { AgentDirectoryResponse, ApiResult } from "@/types/property";
import { mediaProxyPath } from "@/lib/npc/media";
import { formatCount, humanizeSlug } from "@/components/search/search-params";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { NumberedPagination } from "@/components/ui/numbered-pagination";
import { UpstreamErrorState } from "@/components/ui/upstream-error-state";
import { AgentDirectoryCard } from "./AgentDirectoryCard";
import { DirectoryFilters } from "./DirectoryFilters";
import { DirectorySearchBar, DirectoryStateChips } from "./DirectorySearchBar";
import { FeaturedAgentCarousel } from "./FeaturedAgentCarousel";
import {
  directoryCopy,
  directoryHref,
  directoryIntro,
  type DirectoryKind,
  type DirectoryQuery,
} from "./directory";

export interface DirectoryViewProps {
  kind: DirectoryKind;
  query: DirectoryQuery;
  result: ApiResult<AgentDirectoryResponse>;
}

/** Shared `/agents` and `/developers` directory layout. */
export function DirectoryView({ kind, query, result }: DirectoryViewProps) {
  const copy = directoryCopy(kind);
  const states = result.ok ? result.data.states : [];
  const total = result.ok ? result.data.totalCount : null;
  const heading = (result.ok ? result.data.heading?.trim() : "") || copy.h1;
  const stateName = query.state
    ? (states.find((state) => state.slug === query.state)?.name ?? humanizeSlug(query.state))
    : null;

  const head = (
    <section className="border-b border-border bg-card">
      <div className="container-page flex flex-col gap-5 pb-7 pt-8 lg:pt-10">
        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
            {copy.eyebrow}
          </p>
          <h1 className="font-display text-[1.75rem] font-bold leading-[1.15] tracking-[-0.02em] text-foreground lg:text-[2.25rem]">
            {heading}
          </h1>
          <p className="max-w-[820px] text-sm leading-[1.55] text-muted-foreground lg:text-base">
            {total !== null ? (
              <>
                Browse <span className="tnum font-semibold text-foreground">{formatCount(total)}</span>{" "}
                {directoryIntro(copy, stateName)}
              </>
            ) : (
              <>Browse live {directoryIntro(copy, stateName)}</>
            )}
          </p>
        </div>

        <DirectorySearchBar kind={kind} query={query} states={states} />

        {states.length > 0 ? (
          <DirectoryStateChips kind={kind} query={query} states={states} />
        ) : null}
      </div>
    </section>
  );

  if (!result.ok) {
    return (
      <div className="bg-background">
        {head}
        <section className="bg-background">
          <div className="container-page py-8 pb-20 lg:pb-16">
            <div className="mx-auto max-w-2xl">
              <UpstreamErrorState
                failure={result}
                title={`We couldn’t load ${copy.countNoun}`}
                description="The live company directory did not respond. Retry to load the latest directory."
              />
            </div>
          </div>
        </section>
      </div>
    );
  }

  const data = result.data;
  const featured = data.featured.map((agent) => ({
    ...agent,
    logoUrl: mediaProxyPath(agent.logoUrl),
  }));
  const featuredIds = new Set(data.featured.map((agent) => agent.id));

  return (
    <div className="bg-background">
      {head}

      <section className="bg-background">
        <div className="container-page py-8 pb-20 lg:pb-16">
          {featured.length > 0 ? (
            <FeaturedAgentCarousel agents={featured} kind={kind} className="mb-8" />
          ) : null}

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm">
                  {total !== null ? (
                    <>
                      <span className="tnum font-semibold text-foreground">
                        {formatCount(total)}
                      </span>{" "}
                      <span className="text-muted-foreground">
                        {total === 1 ? copy.countNounSingular : copy.countNoun}
                        {stateName ? ` in ${stateName}` : " across Nigeria"}
                      </span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">Live directory</span>
                  )}
                </p>
                {data.totalPages > 1 ? (
                  <p className="text-[13px] text-muted-foreground">
                    Page <span className="tnum font-semibold text-foreground">{data.currentPage}</span>{" "}
                    of <span className="tnum">{formatCount(data.totalPages)}</span>
                  </p>
                ) : null}
              </div>

              {data.items.length > 0 ? (
                <div className="flex flex-col gap-4">
                  {data.items.map((agent, index) => (
                    <AgentDirectoryCard
                      key={`${agent.id}-${index}`}
                      agent={agent}
                      kind={kind}
                      featured={featuredIds.has(agent.id)}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Building2}
                  title={copy.emptyDirectoryTitle}
                  description="Try a different state, clear the keyword, or browse every company in the live directory."
                  action={
                    <Link href={copy.path} className={buttonStyles({ variant: "primary" })}>
                      View all {copy.countNoun}
                    </Link>
                  }
                />
              )}

              {data.totalPages > 1 ? (
                <div className="border-t border-border pt-5">
                  <NumberedPagination
                    currentPage={data.currentPage}
                    totalPages={data.totalPages}
                    buildHref={(page) =>
                      directoryHref(kind, query, { page: page === 1 ? null : page })
                    }
                    label={`${copy.countNounSingular} directory pages`}
                  />
                </div>
              ) : null}
            </div>

            <aside className="min-w-0 lg:sticky lg:top-20">
              <DirectoryFilters kind={kind} query={query} states={states} />
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
