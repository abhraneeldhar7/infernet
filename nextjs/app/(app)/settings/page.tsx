import UserSettingsScreen from "@/components/settings/user-settings-screen";
import { userService } from "@/lib/services/user";

export default async function UserSettingsPage() {
  const { user } = await userService.me();
  return <UserSettingsScreen user={user} />;
}
