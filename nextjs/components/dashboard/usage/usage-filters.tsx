"use client";

import { useState } from "react";
import { ChevronDownIcon, XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export type UsageFilterType = "card" | "provider" | "model";

export type UsageFilterOption = {
  value: string;
  label: string;
};

type UsageFiltersProps = {
  active: UsageFilterType | null;
  cardOptions: UsageFilterOption[];
  providerOptions: UsageFilterOption[];
  modelOptions: UsageFilterOption[];
  selected: Record<UsageFilterType, string[]>;
  onChange: (type: UsageFilterType, values: string[]) => void;
};

const TYPES: { type: UsageFilterType; label: string }[] = [
  { type: "card", label: "Cards" },
  { type: "provider", label: "Providers" },
  { type: "model", label: "Models" },
];

function FilterPopover({
  label,
  options,
  selected,
  onToggle,
  open,
  onOpenChange,
}: {
  label: string;
  options: UsageFilterOption[];
  selected: string[];
  onToggle: (value: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger render={<Button type="button" size="xs" variant="ghost" />}>
        {label}
        <ChevronDownIcon />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-1">
        {options.length === 0 ? (
          <p className="px-2 py-1.5 text-xs text-muted-foreground">Nothing to show.</p>
        ) : (
          options.map((option) => (
            <label
              key={option.value}
              className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-xs hover:bg-muted"
            >
              <Checkbox
                checked={selected.includes(option.value)}
                onCheckedChange={() => onToggle(option.value)}
              />
              <span className="truncate">{option.label}</span>
            </label>
          ))
        )}
      </PopoverContent>
    </Popover>
  );
}

export default function UsageFilters({
  active,
  cardOptions,
  providerOptions,
  modelOptions,
  selected,
  onChange,
}: UsageFiltersProps) {
  const [openType, setOpenType] = useState<UsageFilterType | null>(null);

  const options: Record<UsageFilterType, UsageFilterOption[]> = {
    card: cardOptions,
    provider: providerOptions,
    model: modelOptions,
  };
  const labels: Record<UsageFilterType, string> = {
    card: "Cards",
    provider: "Providers",
    model: "Models",
  };

  const labelFor = (type: UsageFilterType, value: string) =>
    options[type].find((option) => option.value === value)?.label ?? value;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {active ? (
        <>
          {selected[active].map((value) => (
            <span
              key={value}
              className="flex items-center gap-1 rounded-sm border border-border/70 px-2 py-1 text-xs"
            >
              <span className="max-w-40 truncate">{labelFor(active, value)}</span>
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                onClick={() =>
                  onChange(
                    active,
                    selected[active].filter((entry) => entry !== value),
                  )
                }
              >
                <XIcon className="size-3" />
              </button>
            </span>
          ))}
          <FilterPopover
            label={labels[active]}
            options={options[active]}
            selected={selected[active]}
            open={openType === active}
            onOpenChange={(open) => setOpenType(open ? active : null)}
            onToggle={(value) => {
              const values = selected[active];
              onChange(
                active,
                values.includes(value)
                  ? values.filter((entry) => entry !== value)
                  : [...values, value],
              );
            }}
          />
        </>
      ) : (
        TYPES.map(({ type, label }) => (
          <FilterPopover
            key={type}
            label={label}
            options={options[type]}
            selected={selected[type]}
            open={openType === type}
            onOpenChange={(open) => setOpenType(open ? type : null)}
            onToggle={(value) => onChange(type, [value])}
          />
        ))
      )}
    </div>
  );
}
