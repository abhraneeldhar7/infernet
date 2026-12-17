"use client"

import { LogOutIcon, SettingsIcon } from "lucide-react";
import { useUser } from "../providers/user-provider";
import { Avatar, AvatarFallback, AvatarImage } from "./avatar";
import { Button } from "./button";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { Skeleton } from "./skeleton";
import { User } from "@/lib/schema";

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

export default function UserPopover() {
    const { user } = useUser();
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
                        <Button className="w-full justify-between" variant="secondary" size="sm">Settings <SettingsIcon /></Button>
                        <Button className="w-full justify-between" variant="secondary" size="sm">Logout <LogOutIcon /></Button>
                    </div>
                </PopoverContent>
            </Popover>
            : <Skeleton className="aspect-square rounded-[50%] size-8" />
        }
    </>)
}
