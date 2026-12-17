"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useClerk } from "@clerk/nextjs";
import {
    ChevronDown,
    ChartColumnIcon,
    DatabaseIcon,
    HomeIcon,
    LogOutIcon,
    ScrollTextIcon,
    SearchIcon,
    SettingsIcon,
    PlusIcon,
    UserIcon,
    type LucideIcon,
} from "lucide-react";
import Image from "next/image";

import { setActiveWorkspaceAction } from "@/features/workspaces/actions";
import type { User } from "@/lib/schema";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "cn";
import { Skeleton } from "../ui/skeleton";
import UserPopover from "../ui/user-popover";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "../ui/command";

export type RibbonEntity = {
    id: string;
    name: string;
};

type EntityKind = "workspace" | "card" | "pool";

type ScreenRibbonProps = {
    activeEntity: RibbonEntity | null;
    entities: RibbonEntity[];
    user: User | null;
    entityKind?: EntityKind;
    loading?: boolean;
    createLabel?: string;
    onCreate?: () => void;
};

type CommandDefinition = {
    label: string;
    icon: LucideIcon;
    href?: string;
    action?: () => void;
};

type CommandGroupDefinition = {
    heading: string;
    commands: CommandDefinition[];
};

function initials(name: string) {
    if (!name) return "?";
    return name
        .split(" ")
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("");
}

export default function ScreenRibbon({
    activeEntity,
    entities,
    user,
    entityKind = "workspace",
    loading = false,
    createLabel,
    onCreate,
}: ScreenRibbonProps) {

    const router = useRouter();
    const { signOut } = useClerk();
    const [open, setOpen] = useState(false);
    const [commandOpen, setCommandOpen] = useState(false);

    const logout = async () => {
        await signOut();
        router.push("/login");
    };

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                setCommandOpen(true);
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, []);

    const commandGroups: CommandGroupDefinition[] = [
        {
            heading: "App",
            commands: [
                { label: "Overview", href: "/dashboard", icon: HomeIcon },
                { label: "Pools", href: "/dashboard/pools", icon: DatabaseIcon },
                { label: "Usage", href: "/dashboard/usage", icon: ChartColumnIcon },
                { label: "Logs", href: "/dashboard/logs", icon: ScrollTextIcon },
                { label: "Settings", href: "/dashboard/settings", icon: SettingsIcon },
            ],
        },
        {
            heading: "Me",
            commands: [
                { label: "Settings", href: "/settings", icon: UserIcon },
                { label: "Logout", action: () => void logout(), icon: LogOutIcon },
            ],
        },
    ];

    const runCommand = (command: CommandDefinition) => {
        setCommandOpen(false);
        if (command.href) {
            router.push(command.href);
            return;
        }
        command.action?.();
    };

    const selectEntity = async (entity: RibbonEntity) => {
        setOpen(false);
        if (entityKind === "workspace") {
            await setActiveWorkspaceAction(entity.id);
            router.refresh();
            return;
        }
        router.push(`/${entityKind}/${entity.id}`);
    };

    return (
        <div className="w-full flex items-center justify-between px-3 md:px-3 py-2.5 border-b bg-background">
            <div className="flex items-center gap-2.5 md:gap-3">
                <Image src="/logos/infernet_logo_dark_transparent_trimmed.png" className="h-[25px] w-[25px] dark:hidden block object-cover" alt="" height={100} width={100} />
                <Image src="/logos/infernet_logo_light_transparent_trimmed.png" className="h-[25px] w-[25px] hidden dark:block object-cover" alt="" height={100} width={100} />

                <span className="leading-none font-bold text-muted-foreground">/</span>

                {loading ? (
                    <Skeleton className="h-[25px] w-20" />
                ) : (
                    <Popover open={open} onOpenChange={setOpen}>
                        <PopoverTrigger>
                            <div className="flex items-center gap-2 leading-none transition-all rounded-sm hover:bg-muted p-1 pr-2.5">
                                <p className="text-sm truncate max-w-[140px] md:max-w-[120px] w-full">
                                    {activeEntity?.name ?? ""}
                                </p>
                                <ChevronDown size={16} />
                            </div>
                        </PopoverTrigger>
                        <PopoverContent align="start" className="md:w-50">
                            {entities.map((entity) => (
                                <div
                                    key={entity.id}
                                    onClick={() => void selectEntity(entity)}
                                    className={cn(
                                        "flex items-center gap-2 leading-none transition-all rounded-sm hover:bg-muted p-1 pr-2.5 cursor-pointer",
                                        entity.id === activeEntity?.id && "bg-muted/80",
                                    )}
                                >
                                    <div className="text-background rounded-xs p-1 flex items-center justify-center text-[11px] h-[27px] w-[27px] bg-foreground shrink-0">
                                        {initials(entity.name)}
                                    </div>
                                    <p className="text-sm truncate w-full">{entity.name}</p>
                                </div>
                            ))}
                            {createLabel && onCreate && (
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    className="rounded-sm"
                                    onClick={() => {
                                        setOpen(false);
                                        onCreate();
                                    }}
                                >
                                    <PlusIcon /> {createLabel}
                                </Button>
                            )}
                        </PopoverContent>
                    </Popover>
                )}
            </div>

            <div className="flex items-center gap-3">
                <InputGroup className="max-w-sm hidden md:flex" onClick={() => setCommandOpen(true)}>
                    <InputGroupInput placeholder="Search..." readOnly />
                    <InputGroupAddon>
                        <SearchIcon className="text-muted-foreground" />
                    </InputGroupAddon>
                    <InputGroupAddon align="inline-end">
                        <Kbd>⌘K</Kbd>
                    </InputGroupAddon>
                </InputGroup>
                <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
                    <Command>
                        <CommandInput placeholder="Type a command or search..." />
                        <CommandList>
                            <CommandEmpty>No command found</CommandEmpty>
                            {commandGroups.map((group) => (
                                <CommandGroup key={group.heading} heading={group.heading}>
                                    {group.commands.map((command) => (
                                        <CommandItem
                                            key={command.label}
                                            onSelect={() => runCommand(command)}
                                        >
                                            <command.icon />
                                            <span>{command.label}</span>
                                        </CommandItem>
                                    ))}
                                </CommandGroup>
                            ))}
                        </CommandList>
                    </Command>
                </CommandDialog>

                <UserPopover user={user} />
            </div>
        </div>
    );
}
