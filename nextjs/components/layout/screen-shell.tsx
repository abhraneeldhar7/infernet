import ScreenTabs, { type ScreenTab } from "@/components/layout/screen-tabs";
import { cn } from "@/lib/utils";
import { Footer } from "@/components/layout/footer";

type ScreenShellProps = {
    ribbon: React.ReactNode;
    tabs?: ScreenTab[];
    children: React.ReactNode;
};

export default function ScreenShell({ ribbon, tabs, children }: ScreenShellProps) {
    const hasTabs = tabs !== undefined && tabs.length > 0;

    return (
        <div className="relative">
            <div className="z-5 fixed w-full top-0 left-0 flex flex-col">
                {ribbon}
                {hasTabs && <ScreenTabs tabs={tabs} />}
            </div>
            <div className={cn("px-5 min-h-screen", hasTabs ? "pt-29" : "pt-20")}>
                {children}
            </div>
            <Footer />
        </div>
    );
}
