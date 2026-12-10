"use client"

import { cn } from "cn"

interface CircularProgressProps {
  value: number
  color?: string
  strokeWidth?: number
  className?: string
}

export function CircularProgress({
  value,
  color = "currentColor",
  strokeWidth = 6,
  className,
}: CircularProgressProps) {
  const viewBoxSize = 96
  const center = viewBoxSize / 2
  const radius = center - strokeWidth / 2 - 2
  const circumference = 2 * Math.PI * radius
  const clampedValue = Math.max(0, Math.min(100, value))
  const offset = circumference - (clampedValue / 100) * circumference

  return (
    <div
      className={cn("inline-flex shrink-0", className)}
      role="progressbar"
      aria-valuenow={clampedValue}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`} className="transform -rotate-90">
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="opacity-20"
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: "stroke-dashoffset 0.5s ease-out",
          } as React.CSSProperties}
        />
      </svg>
    </div>
  )
}