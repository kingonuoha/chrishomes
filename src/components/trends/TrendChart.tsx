"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MarketTrendData } from "@/types/property";
import { compactNumber, formatTrendValue } from "./format";

const PALETTE = ["var(--primary)", "var(--accent)", "var(--featured)", "var(--muted-foreground)"];
const MAX_CATEGORICAL_BARS = 12;
const AXIS_TICK = { fill: "var(--muted-foreground)", fontSize: 12 };

const TOOLTIP_STYLE = {
  backgroundColor: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: "0.75rem",
  color: "var(--foreground)",
  fontSize: "12px",
  boxShadow: "0 18px 44px -22px rgb(2 6 23 / 0.45)",
} as const;

/** Chart motion is disabled when the visitor prefers reduced motion. */
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(callback: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return true;
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
}

function isTimeLabel(label: string): boolean {
  return (
    /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.test(label) ||
    /^(q[1-4])\s+\d{4}$/i.test(label) ||
    /^\d{4}(-\d{2})?$/.test(label) ||
    /\b(19|20)\d{2}\b/.test(label)
  );
}

interface ChartPoint {
  label: string;
  [key: string]: string | number;
}

interface SeriesTrack {
  key: string;
  name: string;
  color: string;
}

export interface TrendChartProps {
  data: MarketTrendData;
  title?: string;
  className?: string;
}

/**
 * Theme-safe Recharts visualisation. Colors reference CSS variables so the
 * chart stays legible in Light and Dark mode; a semantic table always follows.
 */
export function TrendChart({ data, title, className }: TrendChartProps) {
  const reducedMotion = usePrefersReducedMotion();

  const series = useMemo(
    () => data.chartSeries.filter((item) => Number.isFinite(item.value)),
    [data.chartSeries],
  );

  const categories = useMemo(() => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of series) {
      const name = item.category?.trim() || "Value";
      if (!seen.has(name)) {
        seen.add(name);
        result.push(name);
      }
    }
    return result;
  }, [series]);

  const tracks = useMemo<SeriesTrack[]>(
    () =>
      categories.map((name, index) => ({
        key: `series${index}`,
        name,
        color: PALETTE[index % PALETTE.length],
      })),
    [categories],
  );

  const timeSeries = useMemo(() => {
    if (series.length === 0) return false;
    const timeLabels = series.filter((item) => isTimeLabel(item.label)).length;
    return timeLabels / series.length >= 0.6;
  }, [series]);

  const unit = series.find((item) => item.unit)?.unit;

  const pivot = useMemo<ChartPoint[]>(() => {
    const rows = new Map<string, ChartPoint>();

    for (const item of series) {
      const label = item.label.trim() || "Unlabelled";
      const row = rows.get(label) ?? { label };
      const categoryName = item.category?.trim() || "Value";
      const trackIndex = categories.indexOf(categoryName);
      const key = trackIndex >= 0 ? tracks[trackIndex].key : "series0";
      row[key] = item.value;
      rows.set(label, row);
    }

    return [...rows.values()];
  }, [categories, series, tracks]);

  const categoricalPoints = useMemo(
    () =>
      [...series]
        .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
        .slice(0, MAX_CATEGORICAL_BARS)
        .map((item) => ({
          label: item.label.trim() || "Unlabelled",
          value: item.value,
          categoryName: item.category?.trim() || "Value",
        })),
    [series],
  );

  const heading = title ?? (data.title || "Market chart");
  const ariaSummary = `${heading}. ${series.length} live data points${
    data.periodLabel ? ` for ${data.periodLabel}` : ""
  }. Full values are available in the data table below.`;

  if (timeSeries) {
    return (
      <figure className={className}>
        <div role="img" aria-label={ariaSummary} className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={pivot} margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={{ stroke: "var(--border)" }}
                minTickGap={16}
              />
              <YAxis
                tick={AXIS_TICK}
                tickLine={false}
                axisLine={false}
                width={56}
                tickFormatter={(value: number) => compactNumber(value)}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                labelStyle={{ color: "var(--foreground)", fontWeight: 600 }}
                cursor={{ stroke: "var(--border)" }}
                formatter={(value) => formatTrendValue(Number(value), unit)}
              />
              {tracks.length > 1 ? (
                <Legend
                  wrapperStyle={{ fontSize: 12, color: "var(--muted-foreground)", paddingTop: 8 }}
                />
              ) : null}
              {tracks.map((track) => (
                <Line
                  key={track.key}
                  type="monotone"
                  dataKey={track.key}
                  name={track.name}
                  stroke={track.color}
                  strokeWidth={2}
                  dot={pivot.length <= 3 ? { r: 3 } : false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={!reducedMotion}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <figcaption className="sr-only">{ariaSummary}</figcaption>
      </figure>
    );
  }

  const chartHeight = Math.min(520, Math.max(260, categoricalPoints.length * 34 + 48));

  return (
    <figure className={className}>
      <div role="img" aria-label={ariaSummary} className="w-full" style={{ height: chartHeight }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={categoricalPoints}
            layout="vertical"
            margin={{ top: 4, right: 20, bottom: 4, left: 4 }}
          >
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
            <XAxis
              type="number"
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              tickFormatter={(value: number) => compactNumber(value)}
            />
            <YAxis
              type="category"
              dataKey="label"
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={116}
              tickFormatter={(value: string) =>
                value.length > 16 ? `${value.slice(0, 15)}…` : value
              }
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelStyle={{ color: "var(--foreground)", fontWeight: 600 }}
              cursor={{ fill: "var(--muted)" }}
              formatter={(value) => formatTrendValue(Number(value), unit)}
            />
            <Bar
              dataKey="value"
              name={tracks[0]?.name ?? "Value"}
              radius={[0, 4, 4, 0]}
              barSize={16}
              isAnimationActive={!reducedMotion}
            >
              {categoricalPoints.map((point, index) => {
                const track = tracks.find((item) => item.name === point.categoryName) ?? tracks[0];
                return <Cell key={`${point.label}-${index}`} fill={track?.color ?? PALETTE[0]} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {tracks.length > 1 ? (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {tracks.map((track) => (
            <li key={track.key} className="inline-flex items-center gap-1.5">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: track.color }}
                aria-hidden="true"
              />
              {track.name}
            </li>
          ))}
        </ul>
      ) : null}

      {series.length > MAX_CATEGORICAL_BARS ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Showing the {MAX_CATEGORICAL_BARS} largest values from {series.length} data points. The
          full dataset is in the table below.
        </p>
      ) : null}

      <figcaption className="sr-only">{ariaSummary}</figcaption>
    </figure>
  );
}
