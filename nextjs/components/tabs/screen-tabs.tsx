"use client";

import { Suspense } from "react";

import { Button } from "../ui/button";
import { useActiveTab } from "@/hooks/use-active-tab";

function TabsRow() {
    const { activeTab, setActiveTab, tabs } = useActiveTab();

    return (
        <>
            {tabs.map((tab) => (
                <Button
                    key={tab.key}
                    size="sm"
                    variant={tab.key === activeTab ? "secondary" : "ghost"}
                    onClick={() => setActiveTab(tab.key)}
                >
                    {tab.label}
                </Button>
            ))}
        </>
    );
}

export default function ScreenTabs() {
    return (<div className="w-full flex items-center gap-1.5 py-1.5 px-3 md:px-3 border-b bg-background">
        <Suspense fallback={null}>
            <TabsRow />
        </Suspense>
    </div>)
}
