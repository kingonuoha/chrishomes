import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { MarketTrendData } from "@/types/property";
import { cn } from "@/lib/utils";
import { formatTrendValue, median, parseNumericValue } from "./format";

interface IndexMatcher {
  key: string;
  label: string;
  pattern: RegExp;
}

const MATCHERS: readonly IndexMatcher[] = [
  { key: "rent", label: "Rent", pattern: /\brent\b/i },
  { key: "sale", label: "House price", pattern: /\bsale\b|house price/i },
  { key: "short-let", label: "Short-let", pattern: /short[\s-]?let/i },
];

const VALUE_HEADER = /figure|median|average|mean|price|value|index|rate/i;
const EXCLUDED_HEADER = /range|listing|change|month|year|label|count/i;

interface DerivedStat {
  key: string;
  label: string;
  value: number;
  heading: string;
  caption: string;
  change: number | null;
}

function valueColumn(headers: readonly string[]): number | null {
  const preferred = headers.findIndex(
    (header, index) => index > 0 && VALUE_HEADER.test(header) && !EXCLUDED_HEADER.test(header),
  );
  return preferred > 0 ? preferred : null;
}

function changeColumn(headers: readonly string[]): number | null {
  const index = headers.findIndex((header) => /on last month|month on month|mom|monthly change/i.test(header));
  return index > 0 ? index : null;
}

function numericColumn(rows: readonly string[][], column: number): number[] {
  return rows
    .map((row) => parseNumericValue(row[column] ?? ""))
    .filter((value): value is number => value !== null);
}

/** Reads the unit from real cell text — never assumes a currency. */
function columnUnit(rows: readonly string[][], column: number): string | undefined {
  const sample = rows.map((row) => row[column]?.trim() ?? "").find(Boolean);
  if (!sample) return undefined;
  if (/₦|ngn|naira/i.test(sample)) return "NGN";
  if (/%|percent/i.test(sample)) return "%";
  return undefined;
}

function deriveFromTables(data: MarketTrendData): DerivedStat[] {
  const used = new Set<number>();
  const stats: DerivedStat[] = [];

  for (const matcher of MATCHERS) {
    const tableIndex = data.tables.findIndex(
      (table, index) => !used.has(index) && matcher.pattern.test(table.caption),
    );
    if (tableIndex < 0) continue;

    const table = data.tables[tableIndex];
    const column = valueColumn(table.headers);
    if (column === null) continue;

    const values = numericColumn(table.rows, column);
    const value = median(values);
    if (value === null) continue;

    used.add(tableIndex);

    const changeIndex = changeColumn(table.headers);
    const changes = changeIndex === null ? [] : numericColumn(table.rows, changeIndex);

    stats.push({
      key: matcher.key,
      label: matcher.label,
      value,
      heading: formatTrendValue(value, columnUnit(table.rows, column)),
      caption: `Median across ${values.length} row${values.length === 1 ? "" : "s"}${
        data.periodLabel ? ` · ${data.periodLabel}` : ""
      }`,
      change: median(changes),
    });
  }

  return stats;
}

function deriveFromSeries(data: MarketTrendData): DerivedStat[] {
  return MATCHERS.flatMap((matcher) => {
    const points = data.chartSeries.filter(
      (point) => matcher.pattern.test(point.category ?? "") && Number.isFinite(point.value),
    );
    const value = median(points.map((point) => point.value));
    if (value === null) return [];

    return [
      {
        key: matcher.key,
        label: matcher.label,
        value,
        heading: formatTrendValue(value, points.find((point) => point.unit)?.unit),
        caption: `Median across ${points.length} data point${
          points.length === 1 ? "" : "s"
        }${data.periodLabel ? ` · ${data.periodLabel}` : ""}`,
        change: null,
      },
    ];
  });
}

function deriveStats(data: MarketTrendData): DerivedStat[] {
  const fromTables = deriveFromTables(data);
  if (fromTables.length > 0) return fromTables.slice(0, 3);
  return deriveFromSeries(data).slice(0, 3);
}

function ChangeChip({ change }: { change: number | null }) {
  if (change === null || !Number.isFinite(change)) return null;

  const rising = change > 0;
  const flat = change === 0;
  const Icon = flat ? Minus : rising ? ArrowUpRight : ArrowDownRight;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
        flat
          ? "bg-muted text-muted-foreground"
          : rising
            ? "bg-primary-soft text-primary-soft-foreground"
            : "bg-destructive/10 text-destructive",
      )}
    >
      <Icon className="size-3" aria-hidden="true" />
      <span className="sr-only">
        {flat ? "Median monthly change" : rising ? "Median monthly increase" : "Median monthly decrease"}
        :{" "}
      </span>
      {Math.abs(change).toLocaleString("en-NG", { maximumFractionDigits: 1 })}%
    </span>
  );
}

export interface IndexCardsProps {
  data: MarketTrendData;
  className?: string;
}

/**
 * Compact index strip derived only from parsed tables/series. When the live
 * release has no matching rent/house-price/short-let data, nothing renders.
 */
export function IndexCards({ data, className }: IndexCardsProps) {
  const stats = deriveStats(data);
  if (stats.length === 0) return null;

  return (
    <div className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {stats.map((stat) => (
        <div
          key={stat.key}
          className="rounded-xl border border-border bg-card p-4 shadow-sm lg:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
              {stat.label}
            </p>
            <ChangeChip change={stat.change} />
          </div>
          <p className="mt-2 font-display text-[1.75rem] font-bold leading-none tabular-nums text-foreground">
            {stat.heading}
          </p>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">{stat.caption}</p>
        </div>
      ))}
    </div>
  );
}
