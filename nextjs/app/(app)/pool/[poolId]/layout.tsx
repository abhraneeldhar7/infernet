import { notFound } from "next/navigation";

import ScreenShell from "@/components/layout/screen-shell";
import ScreenRibbon from "@/components/tabs/screen-ribbon";
import type { ScreenTab } from "@/components/tabs/screen-tabs";
import { bootstrapService } from "@/lib/services/bootstrap";
import { providerService } from "@/lib/services/provider";

export default async function PoolLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ poolId: string }>;
}) {
  const { poolId: activePoolId } = await params;
  const { active_workspace } = await bootstrapService.get();
  const providers = active_workspace
    ? await providerService.list(active_workspace.workspace_id)
    : [];
  let activeProvider = providers.find(
    (provider) => provider.provider_id === activePoolId,
  );
  if (!activeProvider) {
    activeProvider = await providerService.get(activePoolId).catch(() => undefined);
  }
  if (!activeProvider) {
    notFound();
  }

  const entities = (
    providers.some((provider) => provider.provider_id === activePoolId)
      ? providers
      : [activeProvider, ...providers]
  ).map((provider) => ({ id: provider.provider_id, name: provider.name }));

  const tabs: ScreenTab[] = [
    { label: "Overview", href: `/pool/${activePoolId}` },
    { label: "Usage", href: `/pool/${activePoolId}/usage` },
    { label: "Settings", href: `/pool/${activePoolId}/settings` },
  ];

  return (
    <ScreenShell
      ribbon={
        <ScreenRibbon
          entityKind="pool"
          activeEntityId={activePoolId}
          entities={entities}
          activeEntity={{ id: activeProvider.provider_id, name: activeProvider.name }}
        />
      }
      tabs={tabs}
    >
      {children}
    </ScreenShell>
  );
}
