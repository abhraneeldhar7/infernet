"use client";

import { useEffect, useState } from "react";
import AvailableProviders from "@/components/providers/available-providers";
import ConnectedProviders from "@/components/providers/connected-providers";
import ScreenTitle from "@/components/shared/screen-title";
import { can } from "@/lib/permissions";
import { useDashboard } from "@/components/context/dashboard-provider";
import { usageService } from "@/lib/services/usage";
import { usageRangeDates } from "@/lib/usage/range";
import type { UsageLog } from "@/lib/entity";
import ProvidersLoading from "./loading";

export default function ProvidersPage() {
  const {
    activeWorkspace,
    membership,
    getConnectedProviders,
    getAvailableProviders,
    getMembersForWorkspace,
    getConnectedProvidersCache,
    getAvailableProvidersCache,
    getMembersCache,
    isLoadingConnectedProviders,
    isLoadingAvailableProviders,
  } = useDashboard();
  const [logs, setLogs] = useState<UsageLog[]>([]);

  useEffect(() => {
    if (!activeWorkspace) return;
    let active = true;
    const workspaceId = activeWorkspace.workspace_id;
    const { from, to } = usageRangeDates({ kind: "preset", range: "7d" });

    void Promise.all([
      getConnectedProviders(),
      getAvailableProviders(),
      getMembersForWorkspace(workspaceId),
      usageService.logs({ workspaceId, from, to, limit: 1000 }),
    ])
      .then(([, , , res]) => {
        if (!active) return;
        setLogs(res.items);
      })
      .catch(() => { });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspace, membership]);

  const workspaceId = activeWorkspace?.workspace_id;
  if (
    isLoadingConnectedProviders ||
    isLoadingAvailableProviders ||
    (workspaceId ? getMembersCache(workspaceId) === null : false)
  ) {
    return <ProvidersLoading />;
  }

  const role = membership.find((entry) => entry.workspaceId === workspaceId)?.role;
  const providers = getConnectedProvidersCache() ?? [];
  const catalogue = getAvailableProvidersCache() ?? [];

  return (
    <div className="content-max mx-auto space-y-10 pt-10">
      <ScreenTitle title="Connected" description="All your current usage is fed by these connected providers." />
      <ConnectedProviders
        providers={providers}
        catalogue={catalogue}
        logs={logs}
        switchDisabled={!can(role, "edit-provider")}
      />
      <AvailableProviders
        workspaceId={workspaceId ?? ""}
        providers={providers}
        catalogue={catalogue}
      />
    </div>
  );
}
