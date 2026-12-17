"use client";

import { type ScreenTab, useActiveTab } from "@/hooks/use-active-tab";

import { Button } from "../ui/button";

export default function ScreenTabs({ tabs }: { tabs: ScreenTab[] }) {
    const { activeTab, setActiveTab } = useActiveTab(tabs);

    return (
        <div className="w-full flex items-center gap-1.5 py-1.5 px-3 md:px-3 border-b bg-background">
            {tabs.map((tab) => (
                <Button
                    key={tab.href}
                    size="sm"
                    variant={tab.href === activeTab?.href ? "secondary" : "ghost"}
                    onClick={() => setActiveTab(tab)}
                >
                    {tab.label}
                </Button>
            ))}
        </div>
    );
}
