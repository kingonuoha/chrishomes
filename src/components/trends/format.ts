/** Display helpers for live market-trend values — no figures are ever synthesised. */

const COMPACT = new Intl.NumberFormat("en-NG", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** Parses upstream display strings such as `₦13.1M`, `12.4%`, or `(0.8)`. */
export function parseNumericValue(raw: string): number | null {
  const text = raw.trim();
  if (!text) return null;

  const negative = /^\(.*\)$/.test(text) || /^[-\u2212\u2013]/.test(text);
  const cleaned = text
    .replace(/[\u2212\u2013]/g, "-")
    .replace(/[₦$£€,\s()]/g, "");
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;

  let value = Number(match[0]);
  if (!Number.isFinite(value)) return null;

  const suffix = cleaned.slice(match.index === undefined ? 0 : match.index + match[0].length);
  if (/^bn/i.test(suffix)) {
    value *= 1_000_000_000;
  } else if (/^m/i.test(suffix)) {
    value *= 1_000_000;
  } else if (/^k/i.test(suffix)) {
    value *= 1_000;
  }

  return negative && value > 0 ? -value : value;
}

/** Right-aligns cells that lead with a number, currency symbol, or sign. */
export function isNumericCell(raw: string): boolean {
  return /^[\s₦$£€]?[-\u2212\u2013+(]?\d/.test(raw.trim());
}

export function compactNumber(value: number): string {
  return COMPACT.format(value);
}

export function formatTrendValue(value: number, unit?: string): string {
  if (/%|percent/i.test(unit ?? "")) {
    return `${new Intl.NumberFormat("en-NG", { maximumFractionDigits: 1 }).format(value)}%`;
  }

  const compact = compactNumber(value);
  if (/₦|ngn|naira/i.test(unit ?? "")) {
    return `₦${compact}`;
  }
  return compact;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2;
  }
  return sorted[middle];
}
