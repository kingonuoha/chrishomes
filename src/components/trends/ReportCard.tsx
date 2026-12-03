import Link from "next/link";
import { ArrowRight, CalendarDays, FileText } from "lucide-react";
import type { MarketReportSummary } from "@/types/property";
import { cn } from "@/lib/utils";

export type { MarketReportSummary };

export interface ReportCardProps {
  report: MarketReportSummary;
  className?: string;
}

function safeInternalHref(href: string): string | null {
  const value = href.trim();
  if (!value.startsWith("/market-reports/") || value.startsWith("//") || value.includes("..")) {
    return null;
  }
  return value;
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

/** Quarterly report card; links only when the loader returns a local report path. */
export function ReportCard({ report, className }: ReportCardProps) {
  const href = safeInternalHref(report.href);
  const published = publishedLabel(report.publishedAt);

  return (
    <article
      className={cn(
        "flex flex-col rounded-xl border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary/30",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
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

      <h3 className="mt-3 flex items-start gap-2 font-display text-lg font-bold leading-snug text-foreground">
        <FileText className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        {report.title}
      </h3>

      {report.summary ? (
        <p className="mt-2 line-clamp-3 text-sm leading-[1.65] text-muted-foreground">
          {report.summary}
        </p>
      ) : null}

      {href ? (
        <div className="mt-auto pt-4">
          <Link
            href={href}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            Read report
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </article>
  );
}
