"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type TransitionBoxProps = {
  stepKey: string | number;
  direction?: "forward" | "backward";
  children: ReactNode;
  className?: string;
};

export function TransitionBox({
  stepKey,
  direction = "forward",
  children,
  className,
}: TransitionBoxProps) {
  return (
    <div
      key={stepKey}
      className={cn(
        "w-full transition-all animate-in fade-in-0 duration-300 ease-out motion-reduce:animate-none",
        direction === "forward" ? "slide-in-from-right-6" : "slide-in-from-left-6",
        className,
      )}
    >
      {children}
    </div>
  );
}
