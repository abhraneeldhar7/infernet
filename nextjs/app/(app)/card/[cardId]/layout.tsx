import ScreenShell from "@/components/layout/screen-shell";
import CardRibbon from "@/components/tabs/card-ribbon";
import type { ScreenTab } from "@/hooks/use-active-tab";

export default async function CardLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ cardId: string }>;
}) {
    const { cardId } = await params;
    const tabs: ScreenTab[] = [
        { label: "Info", href: `/card/${cardId}` },
        { label: "Usage", href: `/card/${cardId}/usage` },
        { label: "Settings", href: `/card/${cardId}/settings` },
    ];

    return (
        <ScreenShell ribbon={<CardRibbon cardId={cardId} />} tabs={tabs}>
            {children}
        </ScreenShell>
    );
}
