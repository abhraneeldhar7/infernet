"use client";

import { usePathname } from "next/navigation";

import { Button } from "../ui/button";
import Link from "next/link";

export type ScreenTab = {
    label: string;
    href: string;
};

export default function ScreenTabs({ tabs }: { tabs: ScreenTab[] }) {
    const pathname = usePathname();
    const activeTab = tabs.find((tab) => tab.href === pathname) ?? tabs[0] ?? null;

    return (
        <div className="w-full flex items-center gap-0.5 py-1 px-3 border-b bg-background">
            {tabs.map((tab) => (
                <Link key={tab.href} href={tab.href}>
                    <Button
                        size="sm"
                        className="h-8"
                        variant={tab.href === activeTab?.href ? "secondary" : "ghost"}
                    >
                        {tab.label}
                    </Button>
                </Link>
            ))}
        </div>
    );
}
