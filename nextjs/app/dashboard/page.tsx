"use client"
import AccessCard from "@/components/access-card/access-card";
import StatCard from "@/components/shared/stat-card";
import { UsageChart } from "@/components/shared/usage-chart";
import ScreenTabs from "@/components/tabs/screen-tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { InputOTPSeparator } from "@/components/ui/input-otp";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { ChevronDown, PlusIcon, ScissorsLineDashed, SearchIcon, SeparatorVertical } from "lucide-react";
import Image from "next/image";

export default function Dashboard() {
    return (<div className="relative">
        <div className="z-5 fixed w-full top-0 left-0 flex flex-col">

            <div className="w-full flex items-center justify-between px-3 md:px-3 py-2.5 border-b bg-background">
                <div className="flex items-center gap-2.5">
                    <Image src="/logos/infernet_logo_dark_transparent_trimmed.png" className="h-[25px] w-[25px] dark:hidden block object-cover" alt="" height={100} width={100} />
                    <Image src="/logos/infernet_logo_light_transparent_trimmed.png" className="h-[25px] w-[25px] hidden dark:block object-cover" alt="" height={100} width={100} />

                    <span className="leading-none font-bold text-muted-foreground">/</span>

                    <Popover>
                        <PopoverTrigger>
                            <div className="flex items-center gap-2 leading-none transition-all rounded-sm hover:bg-muted p-1 pr-2.5">
                                <div className="text-background rounded-xs p-1 flex items-center justify-center text-[11px] h-[25px] w-[25px] bg-foreground">AB</div>
                                <p className="text-sm truncate max-w-[140px] md:max-w-[120px] w-full">Abhraneel Dhar's workspace</p>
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
                        <AvatarFallback>A</AvatarFallback>
                    </Avatar>
                </div>
            </div>



            <ScreenTabs />



        </div>

        <div className="py-28 md:py-30 px-3 md:px-5">
            <div className="content-max mx-auto">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <StatCard />
                    <StatCard />
                    <StatCard />
                    <StatCard />
                </div>

                <div className="mt-20 space-y-10">
                    <div className="flex justify-between">
                        <Label>Usage</Label>
                        <div className="rounded-sm border border-border/70 flex p-0.5">
                            <Button size="xs" variant="secondary">
                                Tokens
                            </Button>
                            <Button size="xs" variant="ghost">
                                USD
                            </Button>
                        </div>
                    </div>
                    <UsageChart />
                </div>

                <div className="mt-20 space-y-3 md:space-y-5">
                    <div className="flex gap-5 items-start justify-between"><Label>Cards</Label>
                        <Button>Create Card</Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <AccessCard className="flex-1" />
                        <AccessCard />
                        <AccessCard />
                        <AccessCard />
                        <AccessCard />
                    </div>
                </div>


            </div>
        </div>







    </div>
    )
}