"use client"

import AccessCard from "@/components/access-card/access-card";
import StatCard from "@/components/shared/stat-card";
import { UsageChart } from "@/components/shared/usage-chart";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useUser } from "@/components/providers/user-provider";
import { useWorkspaces } from "@/components/providers/workspace-provider";

export default function Dashboard() {
    const { user } = useUser();
    const { activeWorkspace, cards, userProviders, usageLogs } = useWorkspaces();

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
                {activeWorkspace && user && cards.map((card, index) => {
                    const userProvider = userProviders?.find((entry) => entry.provider.provider_id === card.provider_id)?.provider;
                    const usedTokens = usageLogs
                        .filter((log) => log.card_id === card.card_id)
                        .reduce((total, log) => total + log.total_tokens, 0);

                    return (
                        <AccessCard
                            key={card.card_id}
                            user={user}
                            provider={userProvider}
                            card={card}
                            usage={{ usedTokens }}
                            className={index === 0 ? "flex-1" : undefined}
                        />
                    );
                })}
            </div>
        </div>
    </div>
    )
}
