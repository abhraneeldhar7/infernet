"use client";

import { Button } from "@/components/ui/button";
import AccessCard from "@/components/access-card/access-card";
import type { CardDetails } from "@/lib/services/card";

const DUMMY_OWNER = {
  user_id: "owner-1",
  name: "Alice Johnson",
  avatar_url: null,
};

const DUMMY_CARDS: CardDetails[] = [
  {
    card_id: "dummy-1",
    workspace_id: "ws-1",
    owner_id: "owner-1",
    owner: DUMMY_OWNER,
    name: "Production API Card",
    inference: [
      {
        provider_id: "prov-1",
        provider_key: "openai",
        model_id: "gpt-4o",
        provider_name: "OpenAI",
        model_name: "GPT-4o",
      },
    ],
    status: "active",
    key_hash: null,
    token_limit: 1000000,
    token_limit_window: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    used_tokens: 245000,
  },
  {
    card_id: "dummy-2",
    workspace_id: "ws-1",
    owner_id: "owner-1",
    owner: DUMMY_OWNER,
    name: "Staging Card",
    inference: [
      {
        provider_id: "prov-2",
        provider_key: "anthropic",
        model_id: "claude-3-5-sonnet",
        provider_name: "Anthropic",
        model_name: "Claude 3.5 Sonnet",
      },
    ],
    status: "active",
    key_hash: null,
    token_limit: 500000,
    token_limit_window: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    used_tokens: 89000,
  },
  {
    card_id: "dummy-3",
    workspace_id: "ws-1",
    owner_id: "owner-1",
    owner: DUMMY_OWNER,
    name: "Dev Card",
    inference: [
      {
        provider_id: "prov-3",
        provider_key: "google",
        model_id: "",
        provider_name: "Google",
        model_name: null,
      },
    ],
    status: "paused",
    key_hash: null,
    token_limit: null,
    token_limit_window: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    used_tokens: 0,
  },
];

type CardEmptyStateProps = {
  cards?: CardDetails[];
  onCreateCardClick?: () => void;
};

export default function CardEmptyState({
  cards = DUMMY_CARDS,
  onCreateCardClick,
}: CardEmptyStateProps) {
  return (
    <div className="mt-10 relative w-full">
      <div className="flex justify-center items-center flex-col">
        <h2 className="text-xl">Create access card</h2>
        <p className="max-w-[300px] mx-auto">
          Lorem ipsum, dolor sit amet consectetur adipisicing elit. Molestias, ea!
        </p>

        <Button size="lg" className="mt-5" onClick={onCreateCardClick}>
          Create Card
        </Button>
      </div>
      <div className="relative w-full h-70 overflow-hidden">
        <AccessCard
          card={cards[0]}
          className="w-70 absolute rotate-[80deg] translate-x-[-80%] left-[50%] -bottom-5 hover:translate-y-[-5px] transition-all hover:scale-[1.02]"
        />
        <AccessCard
          card={cards[1]}
          className="w-70 absolute rotate-[100deg] translate-x-[-20%] left-[50%] -bottom-5 transition-all hover:translate-y-[-5px] hover:scale-[1.02]"
        />
        <AccessCard
          card={cards[2]}
          className="w-70 absolute rotate-[90deg] translate-x-[-50%] left-[50%] bottom-0 transition-all hover:translate-y-[-5px] hover:scale-[1.02]"
        />
      </div>
    </div>
  );
}
