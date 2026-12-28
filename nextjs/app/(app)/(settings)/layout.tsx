import ScreenShell from "@/components/layout/screen-shell";
import ScreenRibbon from "@/components/layout/screen-ribbon";

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ScreenShell ribbon={<ScreenRibbon title="Settings" />}>
      {children}
    </ScreenShell>
  );
}
