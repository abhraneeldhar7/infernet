"use client";

import { useState } from "react";

import AccessCard from "@/components/access-card/access-card";
import CreateCardDialog from "@/components/dashboard/cards/create-card-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { CardDetails } from "@/lib/services/card";
import Link from "next/link";

export default function CardsSection({
  cards,
  workspaceId,
}: {
  cards: CardDetails[];
  workspaceId: string;
}) {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  return (
    <div className="mt-20 space-y-3 md:space-y-5">
      <div className="flex gap-5 items-start justify-between">
        <Label>Cards</Label>
        <Button onClick={() => setCreateDialogOpen(true)}>Create Card</Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {cards.map((card) => (<Link href={`card/${card.card_id}`} key={card.card_id}>
          <AccessCard card={card} />
        </Link>
        ))}
      </div>

      <CreateCardDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        activeWorkspaceId={workspaceId}
        catalogue={[]}
        connectedUserProviders={[]}
        onComplete={() => {
          setCreateDialogOpen(false);
        }}
      />
    </div>
  );
}
