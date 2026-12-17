"use client"

import { useClerk } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { LogOutIcon, SettingsIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "./avatar";
import { Button } from "./button";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { Skeleton } from "./skeleton";
import { User } from "@/lib/schema";
import { ThemeSwitcher } from "./theme-switcher";
import Link from "next/link";

function UserAvatar({ user }: { user: User }) {
    return (<Avatar className="shrink-0">
        {user.avatar_url &&
            <AvatarImage src={user.avatar_url} alt={user.name} />
        }
        <AvatarFallback className="text-sm">{user.name.split(" ")
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? "")
            .join("")}
        </AvatarFallback>
    </Avatar>)
}

export default function UserPopover({ user }: { user: User | null }) {
    const { signOut } = useClerk();
    const router = useRouter();

    const logout = async () => {
        await signOut();
        router.push("/login");
    };

    return (<>
        {user != null ?
            <Popover>
                <PopoverTrigger>
                    <UserAvatar user={user} />
                </PopoverTrigger>
                <PopoverContent className="w-full md:w-50 space-y-1">
                    <div className="flex gap-2 p-1.5 min-w-0">
                        <UserAvatar user={user} />
                        <div className="flex flex-col flex-1 min-w-0">
                            <p className="text-sm truncate">{user.name}</p>
                            <p className="text-xs text-foreground/70 truncate">{user.email}</p>
                        </div>
                    </div>
                    <div className="space-y-0.5 flex flex-col">
                        <div className="group/button inline-flex shrink-0 items-center justify-between rounded-xs border border-transparent bg-clip-padding font-[400] whitespace-nowrap h-7 md:h-8 gap-2 pl-2.5 text-xs">
                            Theme
                            <ThemeSwitcher />
                        </div>
                        <Link className="w-full" href="/settings">
                            <Button className="w-full justify-between mt-1.5" variant="secondary" size="sm">Settings <SettingsIcon /></Button>
                        </Link>
                        <Button className="w-full justify-between" variant="secondary" size="sm" onClick={() => void logout()}>Logout <LogOutIcon /></Button>
                    </div>
                </PopoverContent>
            </Popover>
            : <Skeleton className="aspect-square rounded-[50%] size-8" />
        }
    </>)
}
