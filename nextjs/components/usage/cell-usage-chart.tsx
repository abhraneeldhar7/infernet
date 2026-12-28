"use client";

import { useId } from "react";

type CellUsageChartProps = {
  data: number[];
  width?: number;
  height?: number;
};

export default function CellUsageChart({
  data,
  width = 72,
  height = 24,
}: CellUsageChartProps) {
  const gradientId = useId();

  if (width <= 0 || height <= 0) return null;

  const values = data.map((value) => (Number.isFinite(value) ? Math.max(0, value) : 0));
  if (values.length === 0) return null;
  if (values.length === 1) values.push(values[0]);

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const pad = 2;

  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * width;
    const normalized = span === 0 ? 0.5 : (value - min) / span;
    const y = pad + (1 - normalized) * (height - pad * 2);
    return [x, y] as const;
  });

  const linePath = points
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--chart-2)" stopOpacity={0.24} />
          <stop offset="100%" stopColor="var(--chart-2)" stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path
        d={linePath}
        fill="none"
        stroke="var(--chart-2)"
        strokeWidth={1.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
