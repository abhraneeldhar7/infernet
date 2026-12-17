import ScreenTabs from "@/components/tabs/screen-tabs";
import type { ScreenTab } from "@/hooks/use-active-tab";

type ScreenShellProps = {
    ribbon: React.ReactNode;
    tabs: ScreenTab[];
    children: React.ReactNode;
};

export default function ScreenShell({ ribbon, tabs, children }: ScreenShellProps) {
    return (
        <div className="relative">
            <div className="z-5 fixed w-full top-0 left-0 flex flex-col">
                {ribbon}
                <ScreenTabs tabs={tabs} />
            </div>

            <div className="py-28 md:py-30 px-3 md:px-5">
                {children}
            </div>
        </div>
    );
}
