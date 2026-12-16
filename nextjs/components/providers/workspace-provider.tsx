"use client";

import { createContext, useContext, useEffect, useState } from "react";

import { cardService, type Card } from "@/lib/services/card";
import type { Model } from "@/lib/schema";
import { modelService } from "@/lib/services/model";
import { providerService, type Provider } from "@/lib/services/provider";
import { usageService, type UsageLog, type UsageRange } from "@/lib/services/usage";
import { userService, type User } from "@/lib/services/user";
import { workspaceService, type Workspace } from "@/lib/services/workspace";

const WORKSPACE_STORAGE_KEY = "infernet.last_accessed_workspace_id";

const CACHE_TTL = {
  user: 10 * 60 * 1000,
  provider: 10 * 60 * 1000,
  usage: 10 * 60 * 1000,
};

type CachedUser = {
  fetchedAt: number;
  user: User;
};

type CachedProvider = {
  fetchedAt: number;
  provider: Provider;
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

type WorkspaceContextValue = {
  activeWorkspace: Workspace | null;
  workspaces: Workspace[];
  loading: boolean;
  setActiveWorkspace: (workspace: Workspace) => void;
  cards: Card[];
  userProviders: CachedProvider[] | null;
  usageRange: UsageRange;
  setUsageRange: (range: UsageRange) => void;
  usageLogs: UsageLog[];
  getUserById: (userId: string) => Promise<User>;
  getUserProviderById: (providerId: string) => Promise<Provider>;
  getModelById: (providerKey: string, modelId: string) => Promise<Model>;
  upsertUser: (user: User) => void;
  removeUser: (userId: string) => void;
  upsertUserProvider: (provider: Provider) => void;
  removeUserProvider: (providerId: string) => void;
  upsertModel: (model: Model) => void;
  removeModel: (providerKey: string, modelId: string) => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [activeWorkspace, setActiveWorkspaceState] = useState<Workspace | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [cards, setCards] = useState<Card[]>([]);
  const [workspaceMembers, setWorkspaceMembers] = useState<CachedUser[] | null>(null);
  const [userProviders, setUserProviders] = useState<CachedProvider[] | null>(null);
  const [modelsCache, setModelsCache] = useState<Model[]>([]);
  const [usageRange, setUsageRange] = useState<UsageRange>("day");
  const [usageLogs, setUsageLogs] = useState<UsageLog[]>([]);

  const init = async () => {
    if (!loading) {
      return;
    }
    try {
      const result = await workspaceService.active(readWorkspaceId());
      setWorkspaces(result.workspaces);
      setActiveWorkspaceState(result.active);
      if (result.active) {
        writeWorkspaceId(result.active.workspace_id);
      }
    } catch {
      // keep the current workspace when the load fails
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- init runs once on mount
    void init();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, []);

  const workspaceId = activeWorkspace?.workspace_id ?? null;

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!workspaceId) {
        setCards([]);
        setWorkspaceMembers(null);
        setUserProviders(null);
        setModelsCache([]);
        return;
      }
      try {
        const [cardsResult, providersResult] = await Promise.all([
          cardService.list(workspaceId),
          providerService.list(workspaceId),
        ]);
        if (cancelled) return;
        const fetchedAt = Date.now();
        setCards(cardsResult);
        setUserProviders(providersResult.map((provider) => ({ fetchedAt, provider })));
      } catch {
        if (cancelled) return;
        setCards([]);
        setUserProviders(null);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (!workspaceId) {
        setUsageLogs([]);
        return;
      }
      try {
        const logs = await usageService.logs({ workspaceId, range: usageRange, limit: 200 });
        if (cancelled) return;
        setUsageLogs(logs);
      } catch {
        if (cancelled) return;
        setUsageLogs([]);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [workspaceId, usageRange]);

  const setActiveWorkspace = (workspace: Workspace) => {
    setActiveWorkspaceState(workspace);
    writeWorkspaceId(workspace.workspace_id);
  };

  const upsertUser = (user: User) => {
    const entry = { fetchedAt: Date.now(), user };
    setWorkspaceMembers((current) => {
      const list = current ?? [];
      return list.some((item) => item.user.user_id === user.user_id)
        ? list.map((item) => (item.user.user_id === user.user_id ? entry : item))
        : [...list, entry];
    });
  };

  const removeUser = (userId: string) => {
    setWorkspaceMembers((current) =>
      current ? current.filter((item) => item.user.user_id !== userId) : current,
    );
  };

  const upsertUserProvider = (provider: Provider) => {
    const entry = { fetchedAt: Date.now(), provider };
    setUserProviders((current) => {
      const list = current ?? [];
      return list.some((item) => item.provider.provider_id === provider.provider_id)
        ? list.map((item) =>
            item.provider.provider_id === provider.provider_id ? entry : item,
          )
        : [...list, entry];
    });
  };

  const removeUserProvider = (providerId: string) => {
    setUserProviders((current) =>
      current
        ? current.filter((item) => item.provider.provider_id !== providerId)
        : current,
    );
  };

  const upsertModel = (model: Model) => {
    setModelsCache((current) =>
      current.some(
        (item) =>
          item.provider_key === model.provider_key && item.model_id === model.model_id,
      )
        ? current.map((item) =>
            item.provider_key === model.provider_key && item.model_id === model.model_id
              ? model
              : item,
          )
        : [...current, model],
    );
  };

  const removeModel = (providerKey: string, modelId: string) => {
    setModelsCache((current) =>
      current.filter(
        (item) => !(item.provider_key === providerKey && item.model_id === modelId),
      ),
    );
  };

  const getUserById = async (userId: string): Promise<User> => {
    const cached = workspaceMembers?.find((entry) => entry.user.user_id === userId);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL.user) {
      return cached.user;
    }
    const user = await userService.getById(userId);
    upsertUser(user);
    return user;
  };

  const getUserProviderById = async (providerId: string): Promise<Provider> => {
    if (userProviders === null && workspaceId) {
      const providers = await providerService.list(workspaceId);
      const fetchedAt = Date.now();
      setUserProviders(providers.map((provider) => ({ fetchedAt, provider })));
      const match = providers.find((provider) => provider.provider_id === providerId);
      if (match) {
        return match;
      }
    }
    const cached = userProviders?.find(
      (entry) => entry.provider.provider_id === providerId,
    );
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL.provider) {
      return cached.provider;
    }
    const provider = await providerService.get(providerId);
    upsertUserProvider(provider);
    return provider;
  };

  const getModelById = async (providerKey: string, modelId: string): Promise<Model> => {
    const cached = modelsCache.find(
      (model) => model.provider_key === providerKey && model.model_id === modelId,
    );
    if (cached) {
      return cached;
    }
    const model = await modelService.get(providerKey, modelId);
    upsertModel(model);
    return model;
  };

  return (
    <WorkspaceContext.Provider
      value={{
        activeWorkspace,
        workspaces,
        loading,
        setActiveWorkspace,
        cards,
        userProviders,
        usageRange,
        setUsageRange,
        usageLogs,
        getUserById,
        getUserProviderById,
        getModelById,
        upsertUser,
        removeUser,
        upsertUserProvider,
        removeUserProvider,
        upsertModel,
        removeModel,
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
