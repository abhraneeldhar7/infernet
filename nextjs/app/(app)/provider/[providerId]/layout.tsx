import { notFound } from "next/navigation";

import ScreenShell from "@/components/layout/screen-shell";
import RibbonEntityPopover from "@/components/layout/ribbon-entity-popover";
import ScreenRibbon from "@/components/layout/screen-ribbon";
import type { ScreenTab } from "@/components/layout/screen-tabs";
import { bootstrapService } from "@/lib/services/bootstrap";
import { providerService } from "@/lib/services/provider";

export default async function ProviderLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ providerId: string }>;
}) {
  const { providerId: activeProviderId } = await params;

  const tabs: ScreenTab[] = [
    { label: "Overview", href: `/provider/${activeProviderId}` },
    { label: "Usage", href: `/provider/${activeProviderId}/usage` },
    { label: "Settings", href: `/provider/${activeProviderId}/settings` },
  ];

  return (
    <ScreenShell
      ribbon={
        <ScreenRibbon
          entityKind="provider"
          entitySelector={<ProviderEntitySelector activeProviderId={activeProviderId} />}
        />
      }
      tabs={tabs}
    >
      {children}
    </ScreenShell>
  );
}

async function ProviderEntitySelector({ activeProviderId }: { activeProviderId: string }) {
  const { active_workspace } = await bootstrapService.get();
  const providers = active_workspace
    ? await providerService.list(active_workspace.workspace_id)
    : [];
  let activeProvider = providers.find(
    (provider) => provider.provider_id === activeProviderId,
  );
  
  if (!activeProvider) {
    notFound();
  }

  const entities = (
    providers.some((provider) => provider.provider_id === activeProviderId)
      ? providers
      : [activeProvider, ...providers]
  ).map((provider) => ({
    id: provider.provider_id,
    name: provider.name,
    providerKey: provider.provider_key,
  }));

  return (
    <RibbonEntityPopover
      entityKind="provider"
      activeEntityId={activeProviderId}
      entities={entities}
      activeEntity={{
        id: activeProvider.provider_id,
        name: activeProvider.name,
        providerKey: activeProvider.provider_key,
      }}
    />
  );
}
