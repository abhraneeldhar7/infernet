"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { format, startOfMonth } from "date-fns";

import type { TokenLimitWindow, User, UserProvider, Workspace } from "@/lib/schema";
import { cardService, type CardWithNames } from "@/lib/services/card";
import { providerService } from "@/lib/services/provider";
import { usageService } from "@/lib/services/usage";
import { userService } from "@/lib/services/user";
import { workspaceService } from "@/lib/services/workspace";

const WORKSPACE_STORAGE_KEY = "infernet.last_accessed_workspace_id";
const TTL_MS = 10 * 60_000;

function readWorkspaceId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
}

function writeWorkspaceId(workspaceId: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(WORKSPACE_STORAGE_KEY, workspaceId);
}

function isStale(fetchedAt: number): boolean {
  return !fetchedAt || Date.now() - fetchedAt > TTL_MS;
}

function upsertEntity<T>(items: T[], entity: T, getKey: (item: T) => string): T[] {
  const key = getKey(entity);
  const exists = items.some((item) => getKey(item) === key);
  return exists ? items.map((item) => (getKey(item) === key ? entity : item)) : [...items, entity];
}

function removeEntity<T>(items: T[], id: string | null, getKey: (item: T) => string): T[] {
  if (!id) return items;
  return items.filter((item) => getKey(item) !== id);
}

function cardUsageDates(window: TokenLimitWindow | null, now: Date): { from?: string; to?: string } {
  if (!window) return {};
  const from = window === "month" ? startOfMonth(now) : now;
  return { from: format(from, "yyyy-MM-dd"), to: format(now, "yyyy-MM-dd") };
}

export type ResolvedCard = CardWithNames & {
  usage?: { usedTokens: number };
};

type WorkspaceContextValue = {
  activeWorkspace: Workspace | null;
  workspaceId: string | null;
  availableWorkspaces: Workspace[];
  loading: boolean;
  setActiveWorkspace: (workspace: Workspace) => void;

  cards: ResolvedCard[];
  members: User[];
  providers: UserProvider[];
  cardsLoading: boolean;
  providersLoading: boolean;

  getWorkspaceCards: () => Promise<void>;
  getWorkspaceMembers: () => Promise<void>;
  getWorkspaceProviders: () => Promise<void>;
  getWorkspaceCardById: (cardId: string | null) => Promise<void>;
  getWorkspaceMemberById: (userId: string | null) => Promise<void>;
  getWorkspaceProviderById: (providerId: string | null) => Promise<void>;

  upsertWorkspaceCard: (card: ResolvedCard) => void;
  upsertWorkspaceMember: (member: User) => void;
  upsertWorkspaceProvider: (provider: UserProvider) => void;

  deleteWorkspaceCard: (cardId: string | null) => void;
  deleteWorkspaceMember: (userId: string | null) => void;
  deleteWorkspaceProvider: (providerId: string | null) => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [activeWorkspace, setActiveWorkspaceState] = useState<Workspace | null>(null);
  const [availableWorkspaces, setAvailableWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);

  const [cards, setCards] = useState<ResolvedCard[]>([]);
  const [members, setMembers] = useState<User[]>([]);
  const [providers, setProviders] = useState<UserProvider[]>([]);
  const [cardsLoading, setCardsLoading] = useState(false);
  const [providersLoading, setProvidersLoading] = useState(false);

  const workspaceId = activeWorkspace?.workspace_id ?? null;

  const fetchedAt = useRef({ cards: 0, members: 0, providers: 0 });

  useEffect(() => {
    void (async () => {
      try {
        const result = await workspaceService.active(readWorkspaceId());
        setAvailableWorkspaces(result.workspaces);
        setActiveWorkspaceState(result.active);
        if (result.active) writeWorkspaceId(result.active.workspace_id);
      } catch {
        // keep the current workspace when the load fails
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  function setActiveWorkspace(workspace: Workspace) {
    setActiveWorkspaceState(workspace);
    writeWorkspaceId(workspace.workspace_id);
    fetchedAt.current = { cards: 0, members: 0, providers: 0 };
    setCards([]);
    setMembers([]);
    setProviders([]);
  }

  function upsertWorkspaceCard(card: ResolvedCard) {
    setCards((current) => upsertEntity(current, card, (item) => item.card_id));
  }

  function upsertWorkspaceMember(member: User) {
    setMembers((current) => upsertEntity(current, member, (item) => item.user_id));
  }

  function upsertWorkspaceProvider(provider: UserProvider) {
    setProviders((current) => upsertEntity(current, provider, (item) => item.provider_id));
  }

  function deleteWorkspaceCard(cardId: string | null) {
    setCards((current) => removeEntity(current, cardId, (item) => item.card_id));
  }

  function deleteWorkspaceMember(userId: string | null) {
    setMembers((current) => removeEntity(current, userId, (item) => item.user_id));
  }

  function deleteWorkspaceProvider(providerId: string | null) {
    setProviders((current) => removeEntity(current, providerId, (item) => item.provider_id));
  }

  async function resolveCard(card: CardWithNames): Promise<ResolvedCard> {
    let usage: { usedTokens: number } | undefined;
    if (card.token_limit !== null && workspaceId) {
      try {
        const logs = await usageService.logs({
          workspaceId,
          cardId: card.card_id,
          ...cardUsageDates(card.token_limit_window, new Date()),
        });
        usage = { usedTokens: logs.reduce((total, log) => total + log.total_tokens, 0) };
      } catch {
        usage = undefined;
      }
    }
    return { ...card, usage };
  }

  async function getWorkspaceCards() {
    if (!workspaceId || loading) return;
    if (!isStale(fetchedAt.current.cards)) return;
    setCardsLoading(true);
    try {
      const list = await cardService.list(workspaceId);
      const resolved = await Promise.all(list.map(resolveCard));
      fetchedAt.current.cards = Date.now();
      setCards(resolved);
    } catch {
      // keep the current cards when the load fails
    } finally {
      setCardsLoading(false);
    }
  }

  async function getWorkspaceCardById(cardId: string | null) {
    if (!cardId || !workspaceId || loading) return;
    if (cards.some((card) => card.card_id === cardId)) return;
    try {
      const card = await cardService.get(cardId);
      upsertWorkspaceCard(await resolveCard(card));
    } catch {
      // keep the current cards when the load fails
    }
  }

  async function getWorkspaceMembers() {
    if (!workspaceId || loading) return;
    if (!isStale(fetchedAt.current.members)) return;
    try {
      const list = await workspaceService.members(workspaceId);
      fetchedAt.current.members = Date.now();
      setMembers(list);
    } catch {
      // keep the current members when the load fails
    }
  }

  async function getWorkspaceMemberById(userId: string | null) {
    if (!userId || !workspaceId || loading) return;
    if (members.some((member) => member.user_id === userId)) return;
    try {
      upsertWorkspaceMember(await userService.getById(userId));
    } catch {
      // keep the current members when the load fails
    }
  }

  async function getWorkspaceProviders() {
    if (!workspaceId || loading) return;
    if (!isStale(fetchedAt.current.providers)) return;
    setProvidersLoading(true);
    try {
      const list = await providerService.list(workspaceId);
      fetchedAt.current.providers = Date.now();
      setProviders(list);
    } catch {
      // keep the current providers when the load fails
    } finally {
      setProvidersLoading(false);
    }
  }

  async function getWorkspaceProviderById(providerId: string | null) {
    if (!providerId || !workspaceId || loading) return;
    if (providers.some((provider) => provider.provider_id === providerId)) return;
    try {
      upsertWorkspaceProvider(await providerService.get(providerId));
    } catch {
      // keep the current providers when the load fails
    }
  }

  return (
    <WorkspaceContext.Provider
      value={{
        activeWorkspace,
        workspaceId,
        availableWorkspaces,
        loading,
        setActiveWorkspace,
        cards,
        members,
        providers,
        cardsLoading,
        providersLoading,
        getWorkspaceCards,
        getWorkspaceMembers,
        getWorkspaceProviders,
        getWorkspaceCardById,
        getWorkspaceMemberById,
        getWorkspaceProviderById,
        upsertWorkspaceCard,
        upsertWorkspaceMember,
        upsertWorkspaceProvider,
        deleteWorkspaceCard,
        deleteWorkspaceMember,
        deleteWorkspaceProvider,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspaces() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspaces must be used inside WorkspaceProvider");
  }
  return context;
}
