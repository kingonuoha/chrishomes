import type { MarketTrendData } from "@/types/property";
import { cn } from "@/lib/utils";
import { isNumericCell } from "./format";

export interface TrendTableProps {
  table: MarketTrendData["tables"][number];
  className?: string;
}

/**
 * Always-visible semantic table (caption + thead + tbody). Tables are the
 * primary GEO surface for market data, so a chart never replaces them.
 */
export function TrendTable({ table, className }: TrendTableProps) {
  const caption = table.caption.trim() || "Market data";
  const columnCount = Math.max(table.headers.length, ...table.rows.map((row) => row.length), 1);

  return (
    <div className={cn("overflow-x-auto rounded-xl border border-border", className)}>
      <table className="w-full min-w-[620px] border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        {table.headers.length > 0 ? (
          <thead className="bg-muted/70">
            <tr>
              {table.headers.map((header, index) => (
                <th
                  key={`${header}-${index}`}
                  scope="col"
                  className={cn(
                    "whitespace-nowrap px-4 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground",
                    isNumericCell(header) && "text-right",
                  )}
                >
                  {header}
                </th>
              ))}
              {table.headers.length < columnCount
                ? Array.from({ length: columnCount - table.headers.length }).map((_, index) => (
                    <th key={`empty-header-${index}`} scope="col" className="px-4 py-3">
                      <span className="sr-only">Additional column</span>
                    </th>
                  ))
                : null}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr
              key={rowIndex}
              className="border-t border-border odd:bg-muted/25 last:border-b-0"
            >
              {Array.from({ length: columnCount }).map((_, cellIndex) => {
                const cell = row[cellIndex] ?? "";
                const isRowHeader = cellIndex === 0;
                const numeric = isNumericCell(cell);
                const classes = cn(
                  "px-4 py-3 align-top text-[13px] leading-[1.5]",
                  numeric && "text-right tabular-nums",
                  isRowHeader ? "font-semibold text-foreground" : "text-muted-foreground",
                );

                return isRowHeader ? (
                  <th key={cellIndex} scope="row" className={classes}>
                    {cell}
                  </th>
                ) : (
                  <td key={cellIndex} className={classes}>
                    {cell}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
