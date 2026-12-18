"use client";

import { useEffect, useState } from "react";
import { providerService } from "@/lib/services/provider";
import { useUserProvider } from "@/components/providers/user-provider";
import { useWorkspaceProvider } from "@/components/providers/workspace-provider";
import ScreenRibbon, { type RibbonEntity } from "./screen-ribbon";

export default function PoolRibbon({ poolId }: { poolId: string }) {
  const { user } = useUserProvider();
  const { activeWorkspace } = useWorkspaceProvider();
  const [providers, setProviders] = useState<any[]>([]);

  useEffect(() => {
    let cancelled = false;

    if (!activeWorkspace) return;

    void (async () => {
      try {
        const list = await providerService.list(activeWorkspace.workspace_id);
        if (!cancelled) {
          setProviders(list);
        }
      } catch {
        // ignore
      }
    })();

    return () => { cancelled = true; };
  }, [activeWorkspace]);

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
