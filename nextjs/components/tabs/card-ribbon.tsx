"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useWorkspaces } from "@/components/providers/workspace-provider";

import ScreenRibbon, { type RibbonEntity } from "./screen-ribbon";

export default function CardRibbon({ cardId }: { cardId: string }) {
    const router = useRouter();
    const { workspaceId, loading, cards, cardsLoading, getWorkspaceCards, getWorkspaceCardById } = useWorkspaces();

    useEffect(() => {
        if (!workspaceId || loading) return;
        void getWorkspaceCards();
        void getWorkspaceCardById(cardId);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- getters are stable for a workspace; rerun on ids/loading
    }, [workspaceId, loading, cardId]);

    const activeCard = cards.find((card) => card.card_id === cardId) ?? null;
    const activeEntity: RibbonEntity | null = activeCard
        ? { id: activeCard.card_id, name: activeCard.name }
        : null;
    const entities: RibbonEntity[] = cards.map((card) => ({
        id: card.card_id,
        name: card.name,
    }));

    const handleSelectEntity = (entity: RibbonEntity) => {
        router.push(`/card/${entity.id}`);
    };

    return (
        <ScreenRibbon
            activeEntity={activeEntity}
            entities={entities}
            onSelectEntity={handleSelectEntity}
            loading={loading || cardsLoading}
        />
    );
}
