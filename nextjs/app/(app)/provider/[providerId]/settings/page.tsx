import ProviderSettingsView from "@/components/providers/provider-settings-view";
import { providerService } from "@/lib/services/provider";

export default async function ProviderSettingsPage({
  params,
}: {
  params: Promise<{ providerId: string }>;
}) {
  const { providerId } = await params;
  const [provider, catalogue] = await Promise.all([
    providerService.get(providerId),
    providerService.catalogue(),
  ]);

  return <ProviderSettingsView provider={provider} catalogue={catalogue} />;
}
