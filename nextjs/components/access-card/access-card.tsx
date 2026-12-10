import { cn } from "cn";
import Image from "next/image";
import { CircularProgress } from "@/components/ui/circular-progress";

export default function AccessCard({ className }: { className?: string }) {
    return (<div className={cn("@container rounded-[12px] aspect-[1.6/1] bg-[#101010] relative overflow-hidden", className)}>
        <div className="h-[150%] w-[20%] blur-[80px] bg-[white] absolute -right-5 top-[50%] translate-y-[-50%] rotate-[10deg] rounded-[50%]" />
        <div className="z-[2] text-[white] w-full h-full p-[3%] flex flex-col">
            <div className="flex items-center gap-2">
                <Image src="/logos/infernet_logo_light_transparent_trimmed.png" className="w-[8%] aspect-square object-cover" alt="" height={100} width={100} />
                <p className="text-[5cqw]">John Doe</p>
            </div>
            <div className="flex-1 w-full pt-[10cqw]">
                <div className="px-1 space-y-2">
                    <h4 className="text-[10cqw] truncate leading-none">XOMMIT-cqasd</h4>
                    <div>
                        <p className="text-[4cqw] text-muted font-[300]">
                            openrouter / deepseek v4.1
                        </p>
                    </div>
                </div>

            </div>
            <div className="flex justify-end items-center gap-2">
                <p className="leading-none text-[3.5cqw]">10M/20M</p>
                <CircularProgress value={50} className="w-[5cqw] aspect-square" strokeWidth={15} />
            </div>

        </div>
    </div>)
}