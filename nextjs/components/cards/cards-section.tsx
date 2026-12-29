"use client";

import { useEffect, useState } from "react";

import AccessCard from "@/components/cards/access-card";
import CreateCardDialog from "@/components/cards/create-card-dialog";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/components/context/dashboard-provider";
import { Label } from "@/components/ui/label";
import type { CardSummary } from "@/lib/services/card";
import Link from "next/link";

type CardsSectionProps = {
  cards: CardSummary[];
  label?: string;
};

export default function CardsSection({
  cards,
  label = "Cards",
}: CardsSectionProps) {
  const { activeWorkspace, getModelCache, getModelsByIds } = useDashboard();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  useEffect(() => {
    void getModelsByIds(cards.map((card) => card.fixed_model_id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards]);

  return (
    <div className="mt-20 space-y-3 md:space-y-5">
      <div className="flex gap-5 items-start justify-between">
        <Label>{label}</Label>
        <Button
          disabled={!activeWorkspace}
          onClick={() => setCreateDialogOpen(true)}
        >
          Create Card
        </Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {cards.map((card) => (<Link prefetch="prefetch" href={`/card/${card.card_id}`} key={card.card_id}>
          <AccessCard
            card={{
              ...card,
              model_name: card.fixed_model_id
                ? getModelCache(card.fixed_model_id)?.display_name ?? null
                : null,
            }}
          />
        </Link>
        ))}
      </div>

      <CreateCardDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </div>
  );
}
