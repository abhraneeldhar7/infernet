"use client"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { InputOTPSeparator } from "@/components/ui/input-otp";
import { Kbd } from "@/components/ui/kbd";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { ChevronDown, PlusIcon, ScissorsLineDashed, SearchIcon, SeparatorVertical } from "lucide-react";
import Image from "next/image";

export default function Dashboard() {
    return (<div className="relative">
        <div className="z-5 top-0 left-0 w-full flex items-center justify-between px-2 md:px-3 py-2.5">

            <div className="flex items-center gap-2.5">
                <Image src="/logos/infernet_logo_dark_transparent_trimmed.png" className="h-[25px] w-[25px] dark:hidden block object-cover" alt="" height={100} width={100} />
                <Image src="/logos/infernet_logo_light_transparent_trimmed.png" className="h-[25px] w-[25px] hidden dark:block object-cover" alt="" height={100} width={100} />

                <span className="leading-none font-bold text-muted-foreground">/</span>

                <Popover>
                    <PopoverTrigger>
                        <div className="flex items-center gap-2 leading-none transition-all rounded-sm hover:bg-muted p-1 pr-2.5">
                            <div className="text-background rounded-xs p-1 flex items-center justify-center text-[11px] h-[25px] w-[25px] bg-foreground">AB</div>
                            <p className="text-sm truncate max-w-[120px] w-full">Abhraneel Dhar's workspace</p>
                            <ChevronDown size={16} />
                        </div>
                    </PopoverTrigger>
                    <PopoverContent align="start">
                        <div className="flex items-center gap-2 leading-none transition-all rounded-sm hover:bg-muted p-1 pr-2.5">
                            <div className="text-background rounded-xs p-1 flex items-center justify-center text-[11px] h-[27px] w-[27px] bg-foreground">AB</div>
                            <p className="text-sm truncate max-w-[120px] w-full">Abhraneel Dhar's workspace</p>
                        </div>
                        {/* <div className="px-1 py-0.5">
                            <div className="border-t border-muted-foreground/20 rounded-[4px]"></div>
                        </div> */}
                        <Button variant="secondary" size="sm" className="rounded-sm"><PlusIcon /> Create workspace</Button>
                    </PopoverContent>
                </Popover>
            </div>


            <div className="flex items-center gap-3">
                <InputGroup className="max-w-sm">
                    <InputGroupInput placeholder="Search..." />
                    <InputGroupAddon>
                        <SearchIcon className="text-muted-foreground" />
                    </InputGroupAddon>
                    <InputGroupAddon align="inline-end">
                        <Kbd>⌘K</Kbd>
                    </InputGroupAddon>
                </InputGroup>
                <Avatar>
                    <AvatarFallback>A</AvatarFallback>
                </Avatar>
            </div>


        </div>
    </div>
    )
}