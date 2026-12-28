import UserSettingsScreen from "@/components/settings/user-settings-screen";
import { bootstrapService } from "@/lib/services/bootstrap";

export default async function UserSettingsPage() {
  const { user } = await bootstrapService.get();

  return <UserSettingsScreen initialUser={user} />;
}
