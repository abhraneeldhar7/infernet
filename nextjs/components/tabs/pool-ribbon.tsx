import { getWorkspaceProviders } from "@/features/providers/queries";
import { getShellData } from "@/features/workspaces/queries";

import ScreenRibbon, { type RibbonEntity } from "./screen-ribbon";

export default async function PoolRibbon({ poolId }: { poolId: string }) {
    const [{ user }, providers] = await Promise.all([getShellData(), getWorkspaceProviders()]);

    const activePool = providers.find((pool) => pool.provider_id === poolId) ?? null;
    const activeEntity: RibbonEntity | null = activePool
        ? { id: activePool.provider_id, name: activePool.name }
        : null;
    const entities: RibbonEntity[] = providers.map((pool) => ({
        id: pool.provider_id,
        name: pool.name,
    }));

    return (
        <ScreenRibbon
            activeEntity={activeEntity}
            entities={entities}
            user={user}
            entityKind="pool"
        />
    );
}
