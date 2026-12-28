import CardSettingsView from "@/components/cards/card-settings-view";
import { cardService } from "@/lib/services/card";

export default async function CardSettingsPage({
  params,
}: {
  params: Promise<{ cardId: string }>;
}) {
  const { cardId } = await params;
  const card = await cardService.get(cardId);

  return <CardSettingsView card={card} />;
}
