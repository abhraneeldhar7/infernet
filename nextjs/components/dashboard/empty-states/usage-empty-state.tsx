"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import Image from "next/image";
import { NotebookText } from "lucide-react";
import { PurpleGradient } from "@/lib/images";

type UsageEmptyStateCardProps = {
  title: string;
  subtitle: string;
  description: string;
  dialogDescription: string;
};

function UsageEmptyStateCard({
  title,
  subtitle,
  description,
  dialogDescription,
}: UsageEmptyStateCardProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-sm border h-full flex flex-col justify-between relative bg-muted/60 overflow-hidden p-1 gap-1">
      <div className="space-y-1 bg-background p-2.5 md:p-3.5 rounded-xs">
        <h2 className="text-lg font-semibold text-foreground leading-none">{title}</h2>
        <p className="text-foreground">{description}</p>
      </div>

      <div className="flex justify-end">
        <Dialog open={open} onOpenChange={setOpen}>
          <Button variant="secondary" className="bg-background" size="sm" onClick={() => setOpen(true)}>
            <NotebookText />Read
          </Button>
          <DialogContent showCloseButton={false} className="p-2 pb-17 gap-3">
            <div className="w-full rounded-sm overflow-hidden h-60 relative flex items-center justify-center">
              <Image className="invert opacity-30 dark:opacity-100 absolute z-[-1] inset-0 dark:invert-0" src={PurpleGradient} alt="" height={500} width={500} />
              <h3 className="text-lg">{subtitle}</h3>
            </div>

            <div className="px-2">
              {dialogDescription}
            </div>

            <DialogFooter grid={false} className="justify-end bg-background">
              <Button onClick={() => setOpen(false)}>Close</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

const EMPTY_USAGE_CARDS: Array<{
  title: string;
  subtitle: string;
  description: string;
  dialogDescription: string;
}> = [
    {
      title: "Power your apps",
      subtitle: "Power your apps with infernet",
      description: "Lorem ipsum dolor sit amet consectetur.",
      dialogDescription:
        "Lorem ipsum dolor sit amet consectetur adipisicing elit. Vitae et molestias nihil expedita dicta labore consectetur, fugit nobis sunt tempora ex aliquid eaque non soluta explicabo ullam debitis neque deserunt!",
    },
    {
      title: "List your apps",
      subtitle: "List your apps on infernet",
      description: "Lorem ipsum dolor sit amet consectetur.",
      dialogDescription:
        "Lorem ipsum dolor sit amet consectetur adipisicing elit. Vitae et molestias nihil expedita dicta labore consectetur, fugit nobis sunt tempora ex aliquid eaque non soluta explicabo ullam debitis neque deserunt!",
    },
    {
      title: "Build with infernet",
      subtitle: "Build with infernet",
      description: "Lorem ipsum dolor sit amet consectetur.",
      dialogDescription:
        "Lorem ipsum dolor sit amet consectetur adipisicing elit. Vitae et molestias nihil expedita dicta labore consectetur, fugit nobis sunt tempora ex aliquid eaque non soluta explicabo ullam debitis neque deserunt!",
    },
  ];

type UsageEmptyStateProps = {
  onDismiss: () => void;
};

export default function UsageEmptyState({ onDismiss }: UsageEmptyStateProps) {
  return (<div className="mt-10 flex flex-col gap-3">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      {EMPTY_USAGE_CARDS.map((card, index) => (
        <UsageEmptyStateCard key={index} {...card} />
      ))}
    </div>

    <div className="flex justify-end">
      <Button
        variant="secondary"
        className="bg-background hover:bg-background/50"
        size="sm"
        onClick={onDismiss}
      >
        Hide
      </Button>
    </div>
  </div>
  );
}