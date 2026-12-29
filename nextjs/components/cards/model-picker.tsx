"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ProviderLogo } from "@/components/ui/provider-logo";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

export type ModelPickerOption = {
  model_id: string;
  model_key: string;
  display_name: string;
  provider_key: string;
};

function ModelItem({ model }: { model: ModelPickerOption }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <ProviderLogo providerKey={model.provider_key} size="xs" />
      <span className="truncate">{model.display_name}</span>
    </span>
  );
}

type ModelPickerProps = {
  id?: string;
  models: ModelPickerOption[];
  selected: ModelPickerOption | null;
  onSelect: (modelId: string) => void;
  placeholder?: string;
  disabled?: boolean;
  align?: "start" | "center" | "end";
};

export function ModelPicker({
  id,
  models,
  selected,
  onSelect,
  placeholder = "Select model",
  disabled = false,
  align = "start",
}: ModelPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const normalizedSearch = search.trim().toLowerCase();
  const filteredModels = normalizedSearch
    ? models.filter(
        (model) =>
          model.display_name.toLowerCase().includes(normalizedSearch) ||
          model.model_key.toLowerCase().includes(normalizedSearch),
      )
    : models;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSearch("");
      }}
    >
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            className="w-full justify-start"
            disabled={disabled}
          />
        }
      >
        {selected ? (
          <ModelItem model={selected} />
        ) : (
          <span className="text-muted-foreground">{placeholder}</span>
        )}
      </PopoverTrigger>
      <PopoverContent align={align} className="w-80 p-1">
        <Input
          autoFocus
          placeholder="Search models"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <ScrollArea className="h-50">
          <div className="flex flex-col gap-0.5 p-0.5">
            {filteredModels.map((model) => (
              <button
                key={model.model_id}
                type="button"
                className={cn(
                  "flex w-full items-center rounded-xs px-2 py-1.5 text-left hover:bg-accent",
                  model.model_id === selected?.model_id && "bg-accent",
                )}
                onClick={() => {
                  setOpen(false);
                  setSearch("");
                  onSelect(model.model_id);
                }}
              >
                <ModelItem model={model} />
              </button>
            ))}
            {filteredModels.length === 0 && (
              <p className="p-5 text-xs text-muted-foreground text-center">
                No models found.
              </p>
            )}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
