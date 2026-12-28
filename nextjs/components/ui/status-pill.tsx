"use client"

import type * as React from "react"
import { cn } from "cn"

type StatusPillTone = "success" | "warning" | "destructive" | "foreground"

const toneClasses: Record<StatusPillTone, string> = {
  success: "text-success bg-success/40",
  warning: "text-amber-700 dark:text-amber-400 bg-amber-500/60",
  destructive: "text-red-700 dark:text-red-400 bg-red-500/60",
  foreground: "text-foreground bg-foreground/20",
}

function StatusPill({
  className,
  tone = "foreground",
  ...props
}: React.ComponentProps<"span"> & { tone?: StatusPillTone }) {
  return (
    <span
      data-slot="status-pill"
      className={cn(
        "text-xs inline-flex rounded-xs px-2 py-1.5 font-medium leading-none",
        toneClasses[tone],
        className
      )}
      {...props}
    />
  )
}

export { StatusPill }
