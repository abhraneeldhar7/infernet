"use client";

import { usePathname, useRouter } from "next/navigation";

import { Button } from "../ui/button";

export type ScreenTab = {
    label: string;
    href: string;
};

export default function ScreenTabs({ tabs }: { tabs: ScreenTab[] }) {
    const router = useRouter();
    const pathname = usePathname();
    const activeTab = tabs.find((tab) => tab.href === pathname) ?? tabs[0] ?? null;

    return (
        <div className="w-full flex items-center gap-1.5 py-1.5 px-3 md:px-3 border-b bg-background">
            {tabs.map((tab) => (
                <Button
                    key={tab.href}
                    size="sm"
                    variant={tab.href === activeTab?.href ? "secondary" : "ghost"}
                    onClick={() => router.push(tab.href)}
                >
                    {tab.label}
                </Button>
            ))}
        </div>
    );
}
