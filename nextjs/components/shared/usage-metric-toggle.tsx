"use client";

import { Button } from "@/components/ui/button";
import type { UsageMetric } from "@/features/usage/range";

export type { UsageMetric };

type UsageMetricToggleProps = {
    value: UsageMetric;
    onChange: (value: UsageMetric) => void;
};

export default function UsageMetricToggle({ value, onChange }: UsageMetricToggleProps) {
    return (
        <div className="rounded-sm border border-border/70 flex p-0.5">
            <Button size="xs" variant={value === "tokens" ? "secondary" : "ghost"} onClick={() => onChange("tokens")}>
                Tokens
            </Button>
            <Button size="xs" variant={value === "usd" ? "secondary" : "ghost"} onClick={() => onChange("usd")}>
                USD
            </Button>
        </div>
    );
}
