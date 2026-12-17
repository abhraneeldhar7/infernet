"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useWorkspaces } from "@/components/providers/workspace-provider";

import ScreenRibbon, { type RibbonEntity } from "./screen-ribbon";

export default function PoolRibbon({ poolId }: { poolId: string }) {
    const router = useRouter();
    const { workspaceId, loading, providers, providersLoading, getWorkspaceProviders, getWorkspaceProviderById } = useWorkspaces();

    useEffect(() => {
        if (!workspaceId || loading) return;
        void getWorkspaceProviders();
        void getWorkspaceProviderById(poolId);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- getters are stable for a workspace; rerun on ids/loading
    }, [workspaceId, loading, poolId]);

    const activePool = providers.find((pool) => pool.provider_id === poolId) ?? null;
    const activeEntity: RibbonEntity | null = activePool
        ? { id: activePool.provider_id, name: activePool.name }
        : null;
    const entities: RibbonEntity[] = providers.map((pool) => ({
        id: pool.provider_id,
        name: pool.name,
    }));

    const handleSelectEntity = (entity: RibbonEntity) => {
        router.push(`/pool/${entity.id}`);
    };

    return (
        <ScreenRibbon
            activeEntity={activeEntity}
            entities={entities}
            onSelectEntity={handleSelectEntity}
            loading={loading || providersLoading}
        />
    );
}
