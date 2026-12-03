import Link from "next/link";
import { ArrowRight, FileText, Newspaper } from "lucide-react";
import type { ApiFailure } from "@/types/property";
import { getMarketReports } from "@/lib/npc/parsers/market-trends";
import { EmptyState } from "@/components/ui/empty-state";
import { UpstreamErrorState } from "@/components/ui/upstream-error-state";
import { ReportCard, type MarketReportSummary } from "./ReportCard";
import { SubscribeForm } from "./Subscribe";

function ReportsHero() {
  return (
    <section className="border-b border-border bg-card">
      <div className="container-page py-10 lg:py-14">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
          Market reports
        </p>
        <h1 className="mt-2 max-w-4xl font-display text-[2rem] font-bold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-[2.5rem] lg:text-[3rem]">
          Quarterly property market reports for Nigeria.
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-[1.7] text-muted-foreground lg:text-base">
          A slower, longer read on the same live listing data behind our monthly index — median
          prices, rental yields, and the areas where demand is moving fastest.
        </p>
      </div>
    </section>
  );
}

function ReportsError({ failure }: { failure: ApiFailure }) {
  return (
    <div className="bg-background">
      <ReportsHero />
      <div className="container-page py-10">
        <UpstreamErrorState
          failure={failure}
          title="We couldn’t load the quarterly reports"
          description="The live market-reports feed did not respond. Retry to load published reports."
        />
      </div>
    </div>
  );
}

export async function MarketReportsPage() {
  const result = await getMarketReports();

  if (!result.ok) {
    return <ReportsError failure={result} />;
  }

  const reports: MarketReportSummary[] = result.data;

  return (
    <div className="bg-background">
      <ReportsHero />

      <div className="container-page py-9 lg:py-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              Published reports
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Every report is built from live ChrisHomes listings for the quarter it covers.
            </p>
          </div>
          <Link
            href="/market-trends"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            View the monthly index
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {reports.length > 0 ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {reports.map((report, index) => (
              <ReportCard key={`${report.slug}-${index}`} report={report} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Newspaper}
            title="No quarterly reports yet"
            description="The live reports feed returned no published quarterly reports. Check back after the next release."
            className="mt-5"
          />
        )}

        <div className="mt-10 grid gap-6 border-t border-border pt-8 lg:grid-cols-2 lg:gap-10">
          <section>
            <h2 className="flex items-center gap-2 font-display text-xl font-bold text-foreground sm:text-2xl">
              <FileText className="size-5 text-primary" aria-hidden="true" />
              How we measure price.
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-[1.75] text-muted-foreground">
              <p>
                Price figures in each report are medians of the asking prices advertised on
                ChrisHomes during the report period, grouped by state and property type. Medians are
                used instead of averages so a handful of very expensive listings cannot distort the
                picture.
              </p>
              <p>
                Asking prices are not completed sale prices. Always confirm the price, availability,
                and terms of a specific property with the estate agent or developer listing it.
              </p>
            </div>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">
              Using this data.
            </h2>
            <div className="mt-3 space-y-3 text-sm leading-[1.75] text-muted-foreground">
              <p>
                Use the reports to compare broad price movements between states and property types,
                then narrow your search with live listings and area guides. A median for a whole
                state will not describe every neighbourhood inside it.
              </p>
              <p>
                Where a state has a small number of listings, treat the figure as directional rather
                than definitive. The monthly market trends pages carry the full tables behind each
                release.
              </p>
            </div>
          </section>
        </div>

        <section className="mt-10 rounded-2xl bg-forest p-6 text-forest-foreground lg:p-8">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-center">
            <div>
              <h2 className="font-display text-2xl font-bold leading-tight text-forest-foreground lg:text-[1.75rem]">
                Get each quarterly report by email.
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-forest-muted">
                One email per quarter with the new report and the headline numbers. Release emails
                are not available in this build.
              </p>
            </div>
            <SubscribeForm tone="dark" heading="Email address" />
          </div>
        </section>
      </div>
    </div>
  );
}
