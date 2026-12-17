import { getWorkspaceCards } from "@/features/cards/queries";
import { getShellData } from "@/features/workspaces/queries";

import ScreenRibbon, { type RibbonEntity } from "./screen-ribbon";

export default async function CardRibbon({ cardId }: { cardId: string }) {
    const [{ user }, cards] = await Promise.all([getShellData(), getWorkspaceCards()]);

    const activeCard = cards.find((card) => card.card_id === cardId) ?? null;
    const activeEntity: RibbonEntity | null = activeCard
        ? { id: activeCard.card_id, name: activeCard.name }
        : null;
    const entities: RibbonEntity[] = cards.map((card) => ({
        id: card.card_id,
        name: card.name,
    }));

    return (
        <ScreenRibbon
            activeEntity={activeEntity}
            entities={entities}
            user={user}
            entityKind="card"
        />
    );
}
