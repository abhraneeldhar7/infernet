import ScreenShell from "@/components/layout/screen-shell";
import ScreenRibbon from "@/components/layout/screen-ribbon";

export default function InboxLayout({ children }: { children: React.ReactNode }) {
  return (
    <ScreenShell ribbon={<ScreenRibbon title="Inbox" />}>
      {children}
    </ScreenShell>
  );
}
