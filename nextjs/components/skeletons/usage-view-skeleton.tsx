"use client";

import { useEffect, useState } from "react";

import { UsageChart } from "@/components/shared/usage-chart";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { UsageLogDetails } from "@/lib/services/usage";
import { DEFAULT_USAGE_RANGE } from "@/lib/usage/range";

const RANGE_PRESETS = [
  { label: "Last hour", active: false },
  { label: "Today", active: true },
  { label: "This week", active: false },
  { label: "This month", active: false },
];

const LOG_ROWS = 8;
const WAVE_POINTS = 24;
const WAVE_START = Date.parse("2026-01-01T08:00:00.000Z");
const WAVE_SPAN = 8 * 60 * 60 * 1000;

function waveLogs(phase: number): UsageLogDetails[] {
  return Array.from({ length: WAVE_POINTS }, (_, index) => {
    const progress = index / (WAVE_POINTS - 1);
    const primary = Math.sin(progress * Math.PI * 2.5 - phase);
    const secondary = Math.sin(progress * Math.PI * 5 + phase * 0.5);
    const wave = (primary * 0.75 + secondary * 0.25 + 1) / 2;
    const totalTokens = Math.round(20 + wave * 180);

    return {
      usage_id: `skeleton-${index}`,
      workspace_id: "",
      card_id: "",
      provider_id: "",
      model_id: "",
      status: "ok",
      http_status: 200,
      error_code: null,
      finish_reason: null,
      streamed: false,
      input_tokens: 0,
      output_tokens: 0,
      cached_input_tokens: 0,
      reasoning_tokens: 0,
      cache_write_tokens: 0,
      audio_input_tokens: 0,
      audio_output_tokens: 0,
      image_input_tokens: 0,
      image_output_tokens: 0,
      image_count: 0,
      audio_seconds: 0,
      video_seconds: 0,
      request_count: 1,
      total_tokens: totalTokens,
      cost_usd: totalTokens / 1000,
      cost_source: "calculated",
      latency_ms: null,
      created_at: new Date(WAVE_START + progress * WAVE_SPAN).toISOString(),
      card_name: "",
      provider_name: "",
      provider_key: "",
      provider_owner: null,
      model_name: null,
    };
  });
}

export function UsageChartSkeleton() {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setPhase((value) => value + 0.15);
    }, 100);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div className="mt-5 space-y-10">
      <div className="flex justify-between">
        <div className="space-y-2">
          <Skeleton className="w-7">
            <p className="font-bold opacity-0 leading-none text-2xl">0</p>
          </Skeleton>
          <p className="text-muted-foreground">tokens used</p>
        </div>
        <div className="rounded-sm border border-border/70 flex p-[2px] h-fit">
          <Button size="xs" variant="secondary">
            Tokens
          </Button>
          <Button size="xs" disabled variant="ghost">
            USD
          </Button>
        </div>
      </div>
      <UsageChart logs={waveLogs(phase)} metric="tokens" range={DEFAULT_USAGE_RANGE} disableTooltip />
    </div>
  );
}

export function UsageLogsSkeleton() {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-20">Status</TableHead>
          <TableHead className="w-30">Card</TableHead>
          <TableHead className="w-50">Model</TableHead>
          <TableHead className="w-30">Provider</TableHead>
          <TableHead className="text-right">Tokens</TableHead>
          <TableHead className="text-right">Cost</TableHead>
          <TableHead className="text-right">Latency</TableHead>
          <TableHead className="text-right">Time</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: LOG_ROWS }).map((_, index) => (
          <TableRow key={index}>
            <TableCell>
              <Skeleton className="h-5 w-12 rounded-full" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-5 w-28" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-5 w-40" />
            </TableCell>
            <TableCell>
              <Skeleton className="h-5 w-32" />
            </TableCell>
            <TableCell>
              <Skeleton className="ml-auto h-5 w-16" />
            </TableCell>
            <TableCell>
              <Skeleton className="ml-auto h-5 w-16" />
            </TableCell>
            <TableCell>
              <Skeleton className="ml-auto h-5 w-16" />
            </TableCell>
            <TableCell>
              <Skeleton className="ml-auto h-5 w-16" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export function UsageRangeSkeleton() {
  return (<div className="rounded-xs border border-border/70 flex p-[2px] w-full md:w-fit gap-1 flex items-center justify-between bg-background">
    {RANGE_PRESETS.map((preset) => (
      <Button
        key={preset.label}
        size="xs"
        variant={preset.active ? "secondary" : "ghost"}
        disabled
        className="disabled:opacity-100"
      >
        {preset.label}
      </Button>
    ))}
    <Button size="xs" variant="ghost" disabled className="disabled:opacity-100">
      Custom
    </Button>
  </div>)
}

export default function UsageViewSkeleton() {
  return (
    <div className="content-max mx-auto pb-20 flex flex-col gap-10">
      <div>
        <UsageRangeSkeleton />
        <UsageChartSkeleton />
      </div>
      <UsageLogsSkeleton />
    </div>
  );
}
