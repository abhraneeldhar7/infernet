"use client";

import { ChevronDown, PlusIcon, SearchIcon } from "lucide-react";
import Image from "next/image";

import { useUser } from "@/components/providers/user-provider";
import { useWorkspaces } from "@/components/providers/workspace-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "cn";

function initials(name: string | null) {
    if (!name) return "?";
    return name
        .split(" ")
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("");
}

export default function ScreenRibbon() {
    const { user } = useUser();
    const { activeWorkspace, workspaces, setActiveWorkspace } = useWorkspaces();

    const userInitials = initials(user?.name ?? null);
    const avatarSrc = undefined as string | undefined;

    return (
        <div className="w-full flex items-center justify-between px-3 md:px-3 py-2.5 border-b bg-background">
            <div className="flex items-center gap-2.5">
                <Image src="/logos/infernet_logo_dark_transparent_trimmed.png" className="h-[25px] w-[25px] dark:hidden block object-cover" alt="" height={100} width={100} />
                <Image src="/logos/infernet_logo_light_transparent_trimmed.png" className="h-[25px] w-[25px] hidden dark:block object-cover" alt="" height={100} width={100} />

                <span className="leading-none font-bold text-muted-foreground">/</span>

                <Popover>
                    <PopoverTrigger>
                        <div className="flex items-center gap-2 leading-none transition-all rounded-sm hover:bg-muted p-1 pr-2.5">
                            <div className="text-background rounded-xs p-1 flex items-center justify-center text-[11px] h-[25px] w-[25px] bg-foreground">
                                {initials(activeWorkspace?.name ?? null)}
                            </div>
                            <p className="text-sm truncate max-w-[140px] md:max-w-[120px] w-full">
                                {activeWorkspace?.name ?? "Workspace"}
                            </p>
                            <ChevronDown size={16} />
                        </div>
                    </PopoverTrigger>
                    <PopoverContent align="start">
                        {workspaces.map((workspace) => (
                            <div
                                key={workspace.workspace_id}
                                onClick={() => setActiveWorkspace(workspace)}
                                className={cn(
                                    "flex items-center gap-2 leading-none transition-all rounded-sm hover:bg-muted p-1 pr-2.5 cursor-pointer",
                                    workspace.workspace_id === activeWorkspace?.workspace_id && "bg-muted",
                                )}
                            >
                                <div className="text-background rounded-xs p-1 flex items-center justify-center text-[11px] h-[27px] w-[27px] bg-foreground">
                                    {initials(workspace.name)}
                                </div>
                                <p className="text-sm truncate max-w-[120px] w-full">{workspace.name}</p>
                            </div>
                        ))}
                        <Button variant="secondary" size="sm" className="rounded-sm">
                            <PlusIcon /> Create workspace
                        </Button>
                    </PopoverContent>
                </Popover>
            </div>

            <div className="flex items-center gap-3">
                <InputGroup className="max-w-sm hidden md:flex">
                    <InputGroupInput placeholder="Search..." />
                    <InputGroupAddon>
                        <SearchIcon className="text-muted-foreground" />
                    </InputGroupAddon>
                    <InputGroupAddon align="inline-end">
                        <Kbd>⌘K</Kbd>
                    </InputGroupAddon>
                </InputGroup>
                <Avatar>
                    {avatarSrc ? <AvatarImage src={avatarSrc} alt="" /> : null}
                    <AvatarFallback>{userInitials}</AvatarFallback>
                </Avatar>
            </div>
        </div>
    );
}
