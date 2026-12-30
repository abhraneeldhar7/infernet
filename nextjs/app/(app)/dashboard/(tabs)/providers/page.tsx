"use client";

import { useEffect, useState } from "react";
import AvailableProviders from "@/components/providers/available-providers";
import ConnectedProviders from "@/components/providers/connected-providers";
import {
  AvailableProvidersSkeleton,
  ConnectedProvidersSkeleton,
  ProvidersPageSkeleton,
} from "@/components/providers/providers-page-skeleton";
import ScreenTitle from "@/components/shared/screen-title";
import ScrollToTop from "@/components/shared/scrollToTop";
import { can } from "@/lib/permissions";
import { useDashboard } from "@/components/context/dashboard-provider";
import { providerService, type ProviderInfo } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import { usageRangeDates } from "@/lib/usage/range";
import type { UsageLog } from "@/lib/entity";

export default function ProvidersPage() {
  const {
    activeWorkspace,
    currentUser,
    connectedProviders,
    members,
    getConnectedProviders,
    getMembers,
  } = useDashboard();
  const [catalogue, setCatalogue] = useState<ProviderInfo[] | null>(null);
  const [logs, setLogs] = useState<UsageLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);

  useEffect(() => {
    if (!activeWorkspace) return;
    let active = true;
    const workspaceId = activeWorkspace.workspace_id;
    const { from, to } = usageRangeDates({ kind: "preset", range: "7d" });

    setLogsLoading(true);
    void Promise.all([
      getConnectedProviders(),
      providerService.catalogue(),
      getMembers(workspaceId),
      usageService.logs({ workspaceId, from, to, limit: 1000 }),
    ])
      .then(([, catalogueData, , res]) => {
        if (!active) return;
        setCatalogue(catalogueData);
        setLogs(res.items);
      })
      .catch(() => { })
      .finally(() => {
        if (active) setLogsLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspace]);

  if (!activeWorkspace) {
    return (
      <>
        <ScrollToTop />
        <ProvidersPageSkeleton />
      </>
    );
  }

  const workspaceId = activeWorkspace.workspace_id;
  const role =
    members.items.find((member) => member.user.user_id === currentUser?.user.user_id)
      ?.role ?? null;
  const providers = connectedProviders.items;
  const providersReady = connectedProviders.lastFetched !== null;

  return (
    <div className="content-max mx-auto space-y-10 pt-10">
      <ScreenTitle title="Connected" description="All your current usage is fed by these connected providers." />
      {providersReady ? (
        <ConnectedProviders
          providers={providers}
          catalogue={catalogue ?? []}
          logs={logs}
          logsLoading={logsLoading}
          switchDisabled={!can(role, "edit-provider")}
        />
      ) : (
        <ConnectedProvidersSkeleton />
      )}
      {providersReady && catalogue !== null ? (
        <AvailableProviders
          workspaceId={workspaceId}
          providers={providers}
          catalogue={catalogue}
        />
      ) : (
        <AvailableProvidersSkeleton />
      )}
    </div>
  );
}
