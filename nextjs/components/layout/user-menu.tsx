"use client";
import { LogOutIcon, SettingsIcon } from "lucide-react";
import { UserAvatar } from "@/components/ui/user-avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";
import Link from "next/link";
import { useDashboard } from "@/components/context/dashboard-provider";
import { cn } from "@/lib/utils";

export default function UserMenu() {
    const { currentUser, logout } = useDashboard();
    const user = currentUser?.user ?? null;

    if (!user) {
        return <UserAvatar user={null} loading />;
    }

    return (<>
        <Popover>
            <PopoverTrigger>
                <UserAvatar user={user} />
            </PopoverTrigger>
            <PopoverContent className="w-full md:w-50 space-y-1">
                <div className="flex gap-2 p-1.5 min-w-0">
                    <UserAvatar user={user} />
                    <div className="flex flex-col flex-1 min-w-0">
                        <p className="text-sm truncate">{user.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                    </div>
                </div>
                <div className="space-y-0.5 flex flex-col">
                    <div className="group/button inline-flex shrink-0 items-center justify-between rounded-xs border border-transparent bg-clip-padding font-[400] whitespace-nowrap h-7 md:h-8 gap-2 pl-2.5 text-xs">
                        Theme
                        <ThemeSwitcher />
                    </div>
                    <PopoverClose
                        nativeButton={false}
                        render={<Link href="/settings" />}
                        className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "w-full justify-between mt-1.5 h-9")}
                    >
                        Settings <SettingsIcon />
                    </PopoverClose>

                    <PopoverClose
                        render={<Button className="w-full justify-between text-destructive hover:text-destructive h-9" variant="ghost" size="sm" />}
                        onClick={() => void logout()}
                    >
                        Logout <LogOutIcon />
                    </PopoverClose>
                </div>
            </PopoverContent>
        </Popover>
    </>)
}
