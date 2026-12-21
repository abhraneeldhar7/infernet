"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  HomeIcon,
  DatabaseIcon,
  ChartColumnIcon,
  ScrollTextIcon,
  SettingsIcon,
  UserIcon,
  LogOutIcon,
  SearchIcon,
  type LucideIcon,
} from "lucide-react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { useUserProvider } from "@/components/providers/user-provider";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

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

export default function RibbonCommand() {
  const router = useRouter();
  const { logout } = useUserProvider();
  const [commandOpen, setCommandOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const commandGroups: CommandGroupDefinition[] = [
    {
      heading: "App",
      commands: [
        { label: "Overview", href: "/dashboard", icon: HomeIcon },
        { label: "Providers", href: "/dashboard/providers", icon: DatabaseIcon },
        { label: "Usage", href: "/dashboard/usage", icon: ChartColumnIcon },
        { label: "Logs", href: "/dashboard/logs", icon: ScrollTextIcon },
        { label: "Settings", href: "/dashboard/settings", icon: SettingsIcon },
      ],
    },
    {
      heading: "Me",
      commands: [
        { label: "Settings", href: "/settings", icon: UserIcon },
        { label: "Logout", action: () => void handleLogout(), icon: LogOutIcon },
      ],
    },
  ];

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

  const runCommand = (command: CommandDefinition) => {
    setCommandOpen(false);
    if (command.href) {
      router.push(command.href);
      return;
    }
    command.action?.();
  };

  return (
    <>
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
    </>
  );
}
