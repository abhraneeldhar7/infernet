"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import type { Card, Model, User, UserProvider, Workspace } from "@/lib/schema";
import { cardService } from "@/lib/services/card";
import { modelService } from "@/lib/services/model";
import { providerService } from "@/lib/services/provider";
import { usageService, type UsagePoint, type UsageRange, type UsageSummary } from "@/lib/services/usage";
import type { UsageRangeSelection } from "@/lib/usage-range";
import { usageRangeFilters, usageRangeKey } from "@/lib/usage-range";
import { userService } from "@/lib/services/user";
import { workspaceService } from "@/lib/services/workspace";

const WORKSPACE_STORAGE_KEY = "infernet.last_accessed_workspace_id";

const CACHE_TTL = {
  user: 10 * 60 * 1000,
  provider: 10 * 60 * 1000,
  card: 10 * 60 * 1000,
  usage: 60 * 1000,
};

type CacheEntry<T> = {
  fetchedAt: number;
  value: T;
};

export type CardUsage = {
  usedTokens: number;
};

function readWorkspaceId(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
}

function writeWorkspaceId(workspaceId: string): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(WORKSPACE_STORAGE_KEY, workspaceId);
}

function isFresh<T>(entry: CacheEntry<T> | undefined, ttl: number): entry is CacheEntry<T> {
  return entry !== undefined && Date.now() - entry.fetchedAt < ttl;
}

type WorkspaceContextValue = {
  activeWorkspace: Workspace | null;
  availableWorkspaces: Workspace[];
  loading: boolean;
  setActiveWorkspace: (workspace: Workspace) => void;
  getUserById: (userId: string) => Promise<User>;
  getUserProviders: (workspaceId: string) => Promise<UserProvider[]>;
  getUserProviderById: (providerId: string) => Promise<UserProvider>;
  getCards: (workspaceId: string) => Promise<Card[]>;
  getModelById: (providerKey: string, modelId: string) => Promise<Model>;
  getCardUsage: (workspaceId: string, cardId: string, range: UsageRange | null) => Promise<CardUsage>;
  getUsageSummary: (workspaceId: string, range: UsageRangeSelection) => Promise<UsageSummary>;
  getUsageSeries: (workspaceId: string, range: UsageRangeSelection) => Promise<UsagePoint[]>;
  upsertUser: (user: User) => void;
  removeUser: (userId: string) => void;
  upsertUserProvider: (provider: UserProvider) => void;
  removeUserProvider: (providerId: string) => void;
  upsertCard: (card: Card) => void;
  removeCard: (cardId: string) => void;
  upsertModel: (model: Model) => void;
  upsertCardUsage: (workspaceId: string, cardId: string, range: UsageRange | null, usage: CardUsage) => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function modelCacheKey(providerKey: string, modelId: string) {
  return `${providerKey}:${modelId}`;
}

function usageCacheKey(workspaceId: string, cardId: string, range: UsageRange | null) {
  return `${workspaceId}:${cardId}:${range === null ? "all" : range}`;
}

function rangeCacheKey(workspaceId: string, range: UsageRangeSelection) {
  return `${workspaceId}:${usageRangeKey(range)}`;
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [activeWorkspace, setActiveWorkspaceState] = useState<Workspace | null>(null);
  const [availableWorkspaces, setAvailableWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);

  const usersCache = useRef(new Map<string, CacheEntry<User>>());
  const providersCache = useRef(new Map<string, CacheEntry<UserProvider>>());
  const providerListsCache = useRef(new Map<string, CacheEntry<UserProvider[]>>());
  const cardsCache = useRef(new Map<string, CacheEntry<Card>>());
  const cardListsCache = useRef(new Map<string, CacheEntry<Card[]>>());
  const modelsCache = useRef(new Map<string, Model>());
  const usageCache = useRef(new Map<string, CacheEntry<CardUsage>>());
  const summaryCache = useRef(new Map<string, CacheEntry<UsageSummary>>());
  const seriesCache = useRef(new Map<string, CacheEntry<UsagePoint[]>>());

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      try {
        const result = await workspaceService.active(readWorkspaceId());
        if (cancelled) return;
        setAvailableWorkspaces(result.workspaces);
        setActiveWorkspaceState(result.active);
        if (result.active) {
          writeWorkspaceId(result.active.workspace_id);
        }
      } catch {
        // keep the current workspace when the load fails
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  const setActiveWorkspace = useCallback((workspace: Workspace) => {
    setActiveWorkspaceState(workspace);
    writeWorkspaceId(workspace.workspace_id);
  }, []);

  const upsertUser = useCallback((user: User) => {
    usersCache.current.set(user.user_id, { fetchedAt: Date.now(), value: user });
  }, []);

  const removeUser = useCallback((userId: string) => {
    usersCache.current.delete(userId);
  }, []);

  const upsertUserProvider = useCallback((provider: UserProvider) => {
    providersCache.current.set(provider.provider_id, { fetchedAt: Date.now(), value: provider });
    providerListsCache.current.clear();
  }, []);

  const removeUserProvider = useCallback((providerId: string) => {
    providersCache.current.delete(providerId);
    providerListsCache.current.clear();
  }, []);

  const upsertCard = useCallback((card: Card) => {
    cardsCache.current.set(card.card_id, { fetchedAt: Date.now(), value: card });
    cardListsCache.current.clear();
  }, []);

  const removeCard = useCallback((cardId: string) => {
    cardsCache.current.delete(cardId);
    cardListsCache.current.clear();
  }, []);

  const upsertModel = useCallback((model: Model) => {
    modelsCache.current.set(modelCacheKey(model.provider_key, model.model_id), model);
  }, []);

  const upsertCardUsage = useCallback(
    (workspaceId: string, cardId: string, range: UsageRange | null, usage: CardUsage) => {
      const key = usageCacheKey(workspaceId, cardId, range);
      usageCache.current.set(key, { fetchedAt: Date.now(), value: usage });
    },
    [],
  );

  const getUserById = useCallback(
    async (userId: string): Promise<User> => {
      const cached = usersCache.current.get(userId);
      if (isFresh(cached, CACHE_TTL.user)) {
        return cached.value;
      }
      const user = await userService.getById(userId);
      upsertUser(user);
      return user;
    },
    [upsertUser],
  );

  const getUserProviders = useCallback(
    async (workspaceId: string): Promise<UserProvider[]> => {
      const cached = providerListsCache.current.get(workspaceId);
      if (isFresh(cached, CACHE_TTL.provider)) {
        return cached.value;
      }
      const providers = await providerService.list(workspaceId);
      const fetchedAt = Date.now();
      for (const provider of providers) {
        providersCache.current.set(provider.provider_id, { fetchedAt, value: provider });
      }
      providerListsCache.current.set(workspaceId, { fetchedAt, value: providers });
      return providers;
    },
    [],
  );

  const getUserProviderById = useCallback(
    async (providerId: string): Promise<UserProvider> => {
      const cached = providersCache.current.get(providerId);
      if (isFresh(cached, CACHE_TTL.provider)) {
        return cached.value;
      }
      const provider = await providerService.get(providerId);
      upsertUserProvider(provider);
      return provider;
    },
    [upsertUserProvider],
  );

  const getCards = useCallback(
    async (workspaceId: string): Promise<Card[]> => {
      const cached = cardListsCache.current.get(workspaceId);
      if (isFresh(cached, CACHE_TTL.card)) {
        return cached.value;
      }
      const cards = await cardService.list(workspaceId);
      const fetchedAt = Date.now();
      for (const card of cards) {
        cardsCache.current.set(card.card_id, { fetchedAt, value: card });
      }
      cardListsCache.current.set(workspaceId, { fetchedAt, value: cards });
      return cards;
    },
    [],
  );

  const getModelById = useCallback(
    async (providerKey: string, modelId: string): Promise<Model> => {
      const cached = modelsCache.current.get(modelCacheKey(providerKey, modelId));
      if (cached) {
        return cached;
      }
      const model = await modelService.get(providerKey, modelId);
      upsertModel(model);
      return model;
    },
    [upsertModel],
  );

  const getCardUsage = useCallback(
    async (workspaceId: string, cardId: string, range: UsageRange | null): Promise<CardUsage> => {
      const key = usageCacheKey(workspaceId, cardId, range);
      const cached = usageCache.current.get(key);
      if (isFresh(cached, CACHE_TTL.usage)) {
        return cached.value;
      }
      const summary = await usageService.summary({ workspaceId, cardId, range });
      const usage = { usedTokens: summary.total_tokens };
      upsertCardUsage(workspaceId, cardId, range, usage);
      return usage;
    },
    [upsertCardUsage],
  );

  const getUsageSummary = useCallback(
    async (workspaceId: string, range: UsageRangeSelection): Promise<UsageSummary> => {
      const key = rangeCacheKey(workspaceId, range);
      const cached = summaryCache.current.get(key);
      if (isFresh(cached, CACHE_TTL.usage)) {
        return cached.value;
      }
      const summary = await usageService.summary(usageRangeFilters(workspaceId, range));
      summaryCache.current.set(key, { fetchedAt: Date.now(), value: summary });
      return summary;
    },
    [],
  );

  const getUsageSeries = useCallback(
    async (workspaceId: string, range: UsageRangeSelection): Promise<UsagePoint[]> => {
      const key = rangeCacheKey(workspaceId, range);
      const cached = seriesCache.current.get(key);
      if (isFresh(cached, CACHE_TTL.usage)) {
        return cached.value;
      }
      const points = await usageService.series(usageRangeFilters(workspaceId, range));
      seriesCache.current.set(key, { fetchedAt: Date.now(), value: points });
      return points;
    },
    [],
  );

  return (
    <WorkspaceContext.Provider
      value={{
        activeWorkspace,
        availableWorkspaces,
        loading,
        setActiveWorkspace,
        getUserById,
        getUserProviders,
        getUserProviderById,
        getCards,
        getModelById,
        getCardUsage,
        getUsageSummary,
        getUsageSeries,
        upsertUser,
        removeUser,
        upsertUserProvider,
        removeUserProvider,
        upsertCard,
        removeCard,
        upsertModel,
        upsertCardUsage,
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
