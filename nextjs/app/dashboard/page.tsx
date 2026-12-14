"use client"
export const instant = false

import AccessCard from "@/components/access-card/access-card";
import StatCard from "@/components/shared/stat-card";
import { UsageChart } from "@/components/shared/usage-chart";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export default function Dashboard() {
    return (<div className="content-max mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard />
            <StatCard />
            <StatCard />
            <StatCard />
        </div>

        <div className="mt-20 space-y-10">
            <div className="flex justify-between">
                <Label>Usage</Label>
                <div className="rounded-sm border border-border/70 flex p-0.5">
                    <Button size="xs" variant="secondary">
                        Tokens
                    </Button>
                    <Button size="xs" variant="ghost">
                        USD
                    </Button>
                </div>
            </div>
            <UsageChart />
        </div>

        <div className="mt-20 space-y-3 md:space-y-5">
            <div className="flex gap-5 items-start justify-between"><Label>Cards</Label>
                <Button>Create Card</Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <AccessCard className="flex-1" />
                <AccessCard />
                <AccessCard />
                <AccessCard />
                <AccessCard />
            </div>
        </div>
    </div>
    )
}
