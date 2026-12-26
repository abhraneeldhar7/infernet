"use client"

import type { ReactNode } from "react"
import { differenceInHours, format } from "date-fns"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import type { UsageLogDetails } from "@/lib/services/usage"
import type { UsageMetric, UsageRangeSelection } from "@/lib/usage/range"

type UsageChartProps = {
  logs: UsageLogDetails[]
  metric: UsageMetric
  range: UsageRangeSelection
  disableTooltip?: boolean
}

export function UsageChart({ logs, metric, range, disableTooltip }: UsageChartProps) {
  const useTime =
    range.kind === "preset"
      ? range.range === "1h" || range.range === "today"
      : differenceInHours(range.to, range.from) <= 48

  const chartData = [...logs]
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((log) => ({
      date: log.created_at,
      value: metric === "tokens" ? log.total_tokens : log.cost_usd,
    }))

  const chartConfig = {
    value: {
      label: metric === "tokens" ? "Tokens" : "USD",
      color: "var(--chart-1)",
    },
  } satisfies ChartConfig

  const formatTick = (value: string) => {
    const date = new Date(value)
    return useTime ? format(date, "HH:mm") : format(date, "MMM d")
  }

  const formatLabel = (value: ReactNode) => {
    const date = new Date(String(value))
    return useTime ? format(date, "MMM d, HH:mm") : format(date, "MMM d")
  }

  const formatValue = (value: number | string) => {
    if (metric === "tokens") {
      return Number(value).toLocaleString("en-US")
    }
    return Number(value).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    })
  }

  return (
    <ChartContainer
      config={chartConfig}
      className="aspect-auto h-[250px] w-full"
    >
      <AreaChart data={chartData}>
        <defs>
          <linearGradient id="fillValue" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="5%"
              stopColor="var(--color-value)"
              stopOpacity={0.8}
            />
            <stop
              offset="95%"
              stopColor="var(--color-value)"
              stopOpacity={0.1}
            />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <YAxis hide domain={[0, "auto"]} />
        <XAxis
          dataKey="date"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={32}
          tickFormatter={formatTick}
        />
        {!disableTooltip && (
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent
                labelFormatter={formatLabel}
                indicator="dot"
                formatter={(value) => formatValue(value as number | string)}
              />
            }
          />
        )}
        <Area
          dataKey="value"
          type="monotone"
          fill="url(#fillValue)"
          stroke="var(--color-value)"
          activeDot={!disableTooltip}
        />
        <ChartLegend content={<ChartLegendContent />} />
      </AreaChart>
    </ChartContainer>
  )
}
