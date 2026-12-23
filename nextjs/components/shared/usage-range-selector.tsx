"use client";

import { useState } from "react";
import { cn } from "cn";
import { format } from "date-fns";
import { XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { UsageRangePreset, UsageRangeSelection } from "@/lib/usage/range";

export const DEFAULT_USAGE_RANGE: UsageRangeSelection = { kind: "preset", range: "today" };

const PRESETS: { value: UsageRangePreset; label: string }[] = [
    { value: "1h", label: "Last hour" },
    { value: "today", label: "Today" },
    { value: "7d", label: "This week" },
    { value: "month", label: "This month" },
];

type UsageRangeSelectorProps = {
    value: UsageRangeSelection;
    onChange: (value: UsageRangeSelection) => void;
};

export default function UsageRangeSelector({ value, onChange }: UsageRangeSelectorProps) {
    const [custom, setCustom] = useState(value.kind === "custom");
    const [from, setFrom] = useState<Date | undefined>(value.kind === "custom" ? value.from : undefined);
    const [to, setTo] = useState<Date | undefined>(value.kind === "custom" ? value.to : undefined);
    const [fromOpen, setFromOpen] = useState(false);
    const [toOpen, setToOpen] = useState(false);

    const selectFrom = (date: Date | undefined) => {
        if (!date) return;
        setFrom(date);
        setFromOpen(false);
        setToOpen(true);
    };

    const selectTo = (date: Date | undefined) => {
        if (!date || !from) return;
        setTo(date);
        setToOpen(false);
        onChange({ kind: "custom", from, to: date });
    };

    const reset = () => {
        setCustom(false);
        setFrom(undefined);
        setTo(undefined);
        setFromOpen(false);
        setToOpen(false);
        onChange(DEFAULT_USAGE_RANGE);
    };

    const openCustom = () => {
        setCustom(true);
        setFromOpen(true);
        setToOpen(false);
    };

    return (
        <div
            className={cn(
                "rounded-sm border border-border/70 flex p-[2px] w-full md:w-fit gap-1 flex items-center justify-between bg-background",
                custom && "border-0",
            )}
        >
            {custom ? (
                <div className="flex gap-5 items-start">
                    <Button size="icon-sm" variant="secondary" onClick={reset}>
                        <XIcon />
                    </Button>
                    <div className="flex gap-5 items-start">
                        <div className="space-y-1">
                            <Label>From</Label>
                            <Popover
                                open={fromOpen}
                                onOpenChange={(open) => {
                                    setFromOpen(open);
                                    if (open) setToOpen(false);
                                }}
                            >
                                <PopoverTrigger className="text-sm leading-none px-3 py-2 bg-secondary rounded-md border">
                                    {from ? format(from, "MMM d, yyyy") : "Select date"}
                                </PopoverTrigger>
                                <PopoverContent align="start" className="w-auto p-0">
                                    <Calendar
                                        mode="single"
                                        selected={from}
                                        onSelect={selectFrom}
                                        disabled={to ? { after: to } : undefined}
                                    />
                                </PopoverContent>
                            </Popover>
                        </div>
                        <div className="space-y-1">
                            <Label>To</Label>
                            <Popover
                                open={toOpen}
                                onOpenChange={(open) => {
                                    setToOpen(open);
                                    if (open) setFromOpen(false);
                                }}
                            >
                                <PopoverTrigger className="text-sm leading-none px-3 py-2 bg-secondary rounded-md border">
                                    {to ? format(to, "MMM d, yyyy") : "Select date"}
                                </PopoverTrigger>
                                <PopoverContent align="start" className="w-auto p-0">
                                    <Calendar
                                        mode="single"
                                        selected={to}
                                        onSelect={selectTo}
                                        disabled={from ? { before: from } : undefined}
                                    />
                                </PopoverContent>
                            </Popover>
                        </div>
                    </div>
                </div>
            ) : (
                <>
                    {PRESETS.map((preset) => (
                        <Button
                            key={preset.value}
                            size="xs"
                            variant={value.kind === "preset" && value.range === preset.value ? "secondary" : "ghost"}
                            onClick={() => onChange({ kind: "preset", range: preset.value })}
                        >
                            {preset.label}
                        </Button>
                    ))}
                    <Button size="xs" variant="ghost" onClick={openCustom}>
                        Custom
                    </Button>
                </>
            )}
        </div>
    );
}
