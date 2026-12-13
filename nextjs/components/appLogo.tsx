import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function AppLogo({ className }: { className?: string }) {
    return (
        <div
            className={cn(
                "relative isolate aspect-square w-20 shrink-0 [container-type:inline-size]",
                className,
            )}
        >
            <span
                className={cn(
                    "absolute top-[50%] left-[50%] w-[80%] h-[70%] rounded-[30%] bg-foreground/80 backdrop-blur-[10px] backdrop-brightness-[1.5] [transform:translateX(-80%)_translateY(-50%)_scale(0.7)_perspective(164cqw)_rotateY(55deg)]",
                )}
            />
            <span
                className={cn(
                    "absolute top-[50%] left-[50%] w-[90%] h-[70%] [transform:translateX(-50%)_translateY(-50%)_scale(0.875)_perspective(164cqw)_rotateY(55deg)] rounded-[20%] bg-foreground/80 backdrop-blur-[10px] backdrop-brightness-[1.2]",
                )}
            />
            <span
                className={cn(
                    "absolute top-[50%] left-[50%] w-[80%] h-[70%] rounded-[20%] bg-foreground/80 backdrop-blur-[10px] backdrop-brightness-[1.1] [transform:translateX(-25%)_translateY(-50%)_scale(1)_perspective(164cqw)_rotateY(55deg)]",
                )}
            />
        </div>
    );
}
