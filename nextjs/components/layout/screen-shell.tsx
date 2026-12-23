import ScreenTabs, { type ScreenTab } from "@/components/tabs/screen-tabs";
import FooterLogo from "../shared/footer";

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

            <div className="pt-29 px-5 min-h-screen">
                {children}
            </div>

            <div className="px-5 mt-20 md:mt-30">
                <div className="mx-auto max-w-[1000px]  flex justify-center overflow-hidden">
                    <FooterLogo />
                </div>
            </div>

        </div>
    );
}
