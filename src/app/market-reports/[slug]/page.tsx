import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, FileText } from "lucide-react";
import { getMarketReports } from "@/lib/npc/parsers/market-trends";
import { JsonLd } from "@/components/seo/JsonLd";
import { UpstreamErrorState } from "@/components/ui/upstream-error-state";
import { buildMarketReportMetadata, marketReportJsonLd } from "@/lib/seo/trends";

export const dynamic = "force-dynamic";

interface MarketReportPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: MarketReportPageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildMarketReportMetadata(slug);
}

function publishedLabel(value: string | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/**
 * Report overview shell. The live loader exposes report summaries only, so a
 * detail request resolves the card metadata and links readers to the monthly
 * index rather than inventing report body copy.
 */
export default async function MarketReportPage({ params }: MarketReportPageProps) {
  const { slug } = await params;
  if (!slug || slug.length > 160) notFound();

  const result = await getMarketReports();

  if (!result.ok) {
    if (result.error.code === "NOT_FOUND") notFound();

    return (
      <div className="bg-background">
        <div className="container-page py-14">
          <div className="mx-auto max-w-2xl space-y-6">
            <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
              Market report
            </h1>
            <UpstreamErrorState
              failure={result}
              title="We couldn’t load this report"
              description="The live reports feed did not respond. Retry to load the report overview."
            />
          </div>
        </div>
      </div>
    );
  }

  const report = result.data.find(
    (item) => item.slug === slug || item.href.endsWith(`/${slug}`),
  );

  if (!report) notFound();

  const published = publishedLabel(report.publishedAt);

  return (
    <div className="bg-background">
      <JsonLd data={marketReportJsonLd(result, slug)} />
      <section className="border-b border-border bg-card">
        <div className="container-page py-8 lg:py-12">
          <nav aria-label="Breadcrumb" className="text-xs font-medium text-muted-foreground">
            <Link href="/market-reports" className="inline-flex items-center gap-1.5 hover:text-primary">
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              All market reports
            </Link>
          </nav>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-bold text-primary-soft-foreground">
              {report.periodLabel || report.title}
            </span>
            {published ? (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <CalendarDays className="size-3" aria-hidden="true" />
                Published {published}
              </span>
            ) : null}
          </div>

          <h1 className="mt-3 max-w-4xl font-display text-[2rem] font-bold leading-[1.1] tracking-[-0.025em] text-foreground lg:text-[2.75rem]">
            {report.title || "Market report"}
          </h1>

          {report.summary ? (
            <p className="mt-4 max-w-3xl text-sm leading-[1.75] text-muted-foreground lg:text-base">
              {report.summary}
            </p>
          ) : null}
        </div>
      </section>

      <div className="container-page py-9 lg:py-12">
        <section className="max-w-3xl rounded-xl border border-border bg-card p-5 shadow-sm lg:p-7">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
            <FileText className="size-5 text-primary" aria-hidden="true" />
            Report overview
          </h2>
          <p className="mt-3 text-sm leading-[1.75] text-muted-foreground">
            Quarterly report body copy and downloads are not available in this build. The monthly
            market trends pages carry the live tables behind this release.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/market-trends"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              View market trends
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/market-reports"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted"
            >
              All reports
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
