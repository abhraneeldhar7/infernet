"use client";

import { createContext, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import type { ClerkMembership, InboxItem, Model, User, Workspace, WorkspaceMemberRole } from "@/lib/entity";
import type { CardSummary } from "@/lib/services/card";
import type { UserProviderDetails } from "@/lib/services/provider";
import { bootstrapService } from "@/lib/services/bootstrap";
import { workspaceService } from "@/lib/services/workspace";
import { providerService } from "@/lib/services/provider";
import { cardService } from "@/lib/services/card";
import { inboxService } from "@/lib/services/inbox";

const TTL = {
  cards: 5 * 60 * 1000,
  connectedProviders: 5 * 60 * 1000,
  models: 30 * 60 * 1000,
  inbox: 1 * 60 * 1000,
  members: 2 * 60 * 1000,
} as const;

type EntityKey = keyof typeof TTL;

export type CachedArray<T> = {
  items: Array<T & { lastFetched: number }>;
  lastFetched: number | null;
};

export type Member = {
  user: User;
  role: WorkspaceMemberRole | null;
};

type Cache = {
  cards: CachedArray<CardSummary>;
  connectedProviders: CachedArray<UserProviderDetails>;
  models: CachedArray<Model>;
  inbox: CachedArray<InboxItem>;
  members: CachedArray<Member>;
};

const emptyArray = <T,>(): CachedArray<T> => ({ items: [], lastFetched: null });

const createCache = (): Cache => ({
  cards: emptyArray(),
  connectedProviders: emptyArray(),
  models: emptyArray(),
  inbox: emptyArray(),
  members: emptyArray(),
});

type CurrentUser = {
  user: User;
  membership: ClerkMembership[];
};

type DashboardContext = {
  currentUser: CurrentUser | null;
  setCurrentUser: (currentUser: CurrentUser | null) => void;
  logout: () => Promise<void>;
  activeWorkspace: Workspace | null;
  availableWorkspaces: Workspace[];
  setActiveWorkspace: (workspaceId: string) => void;
  setWorkspaceData: (activeWorkspace: Workspace | null, availableWorkspaces: Workspace[]) => void;
  clearWorkspaceCache: () => void;

  cards: CachedArray<CardSummary>;
  connectedProviders: CachedArray<UserProviderDetails>;
  models: CachedArray<Model>;
  inbox: CachedArray<InboxItem>;
  members: CachedArray<Member>;

  getCardsForWorkspace: () => Promise<CardSummary[]>;
  getCardsForProvider: (providerId: string) => Promise<CardSummary[]>;
  getConnectedProviders: () => Promise<UserProviderDetails[]>;
  getCardById: (cardId: string) => Promise<CardSummary>;
  getProviderById: (providerId: string) => Promise<UserProviderDetails>;
  getUserById: (userId: string) => User | null;
  getModelById: (modelId: string) => Promise<Model>;
  getInbox: (workspaceId?: string) => Promise<InboxItem[]>;
  getMembers: (workspaceId: string) => Promise<Member[]>;

  upsertCard: (card: CardSummary | CardSummary[]) => void;
  upsertProvider: (provider: UserProviderDetails | UserProviderDetails[]) => void;
  upsertModel: (model: Model | Model[]) => void;
  upsertInbox: (item: InboxItem | InboxItem[]) => void;
  upsertMember: (member: Member | Member[]) => void;

  removeCard: (cardId: string) => void;
  removeProvider: (providerId: string) => void;
  removeModel: (modelId: string) => void;
  removeMember: (userId: string) => void;

  cardsLoading: boolean;
  connectedProvidersLoading: boolean;
  modelsLoading: boolean;
  inboxLoading: boolean;
  membersLoading: boolean;
};

const DashboardContext = createContext<DashboardContext | null>(null);

export function DashboardProvider({ children }: { children: ReactNode }) {
  const { signOut, isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const [currentUser, setCurrentUserState] = useState<CurrentUser | null>(null);
  const [activeWorkspace, setActiveWorkspaceState] = useState<Workspace | null>(null);
  const [availableWorkspaces, setAvailableWorkspacesState] = useState<Workspace[]>([]);

  const cacheRef = useRef<Cache>(createCache());
  const cacheVersionRef = useRef(0);
  const inFlightRef = useRef<Map<string, Promise<unknown>>>(new Map());
  const [, rerender] = useReducer((value: number) => value + 1, 0);

  const getArray = <T,>(key: EntityKey): CachedArray<T> =>
    cacheRef.current[key] as CachedArray<T>;

  const setArray = <T,>(key: EntityKey, value: CachedArray<T>) => {
    (cacheRef.current as unknown as Record<string, CachedArray<unknown>>)[key] = value;
  };

  const isLoading = (key: EntityKey): boolean => {
    for (const poolKey of inFlightRef.current.keys()) {
      if (poolKey.startsWith(`${key}:`)) return true;
    }
    return false;
  };

  const runPool = <T,>(
    poolKey: string,
    task: (isCurrent: () => boolean) => Promise<T>,
  ): Promise<T> => {
    const existing = inFlightRef.current.get(poolKey);
    if (existing) return existing as Promise<T>;
    const version = cacheVersionRef.current;
    const isCurrent = () => cacheVersionRef.current === version;
    const entry = { promise: null as unknown as Promise<T> };
    entry.promise = (async () => {
      try {
        return await task(isCurrent);
      } finally {
        if (isCurrent() && inFlightRef.current.get(poolKey) === entry.promise) {
          inFlightRef.current.delete(poolKey);
          rerender();
        }
      }
    })();
    inFlightRef.current.set(poolKey, entry.promise);
    rerender();
    return entry.promise;
  };

  const upsertMany = <T,>(key: EntityKey, incoming: T[], keyOf: (item: T) => string) => {
    if (incoming.length === 0) return;
    const array = getArray<T>(key);
    const now = Date.now();
    const incomingByKey = new Map(incoming.map((item) => [keyOf(item), item]));
    const existingKeys = array.items.map((item) => keyOf(item));
    const existingKeySet = new Set(existingKeys);
    const nextItems = array.items.map((item) => {
      const replacement = incomingByKey.get(keyOf(item));
      return replacement !== undefined
        ? { ...replacement, lastFetched: now }
        : item;
    });
    for (const item of incoming) {
      const itemKey = keyOf(item);
      if (!existingKeySet.has(itemKey)) {
        nextItems.push({ ...item, lastFetched: now });
      }
    }
    const coversAllExisting =
      array.lastFetched !== null &&
      existingKeys.every((itemKey) => incomingByKey.has(itemKey));
    setArray(key, {
      items: nextItems,
      lastFetched: coversAllExisting ? now : array.lastFetched,
    });
    rerender();
  };

  const removeFromArray = <T,>(key: EntityKey, id: string, keyOf: (item: T) => string) => {
    const array = getArray<T>(key);
    setArray(key, {
      ...array,
      items: array.items.filter((item) => keyOf(item) !== id),
    });
    rerender();
  };

  const loadList = async <T,>(
    key: EntityKey,
    fetch: () => Promise<T[]>,
    keyOf: (item: T) => string,
  ): Promise<T[]> => {
    const array = getArray<T>(key);
    if (array.lastFetched !== null && Date.now() - array.lastFetched < TTL[key]) {
      return array.items;
    }
    return runPool(`${key}:list`, async (isCurrent) => {
      const data = await fetch();
      if (!isCurrent()) return data;
      const now = Date.now();
      setArray(key, {
        items: data.map((item) => ({ ...item, lastFetched: now })),
        lastFetched: now,
      });
      rerender();
      return data;
    });
  };

  const loadItem = async <T,>(
    key: EntityKey,
    id: string,
    keyOf: (item: T) => string,
    fetch: () => Promise<T>,
  ): Promise<T> => {
    const array = getArray<T>(key);
    const existing = array.items.find((item) => keyOf(item) === id);
    if (existing && Date.now() - existing.lastFetched < TTL[key]) {
      return existing;
    }
    return runPool(`${key}:item:${id}`, async (isCurrent) => {
      const data = await fetch();
      if (isCurrent()) {
        upsertMany(key, [data], keyOf);
      }
      return data;
    });
  };

  const getCardsForWorkspace = async (): Promise<CardSummary[]> => {
    const workspace = activeWorkspace;
    if (!workspace) return [];
    return loadList(
      "cards",
      () => cardService.list(workspace.workspace_id),
      (card) => card.card_id,
    );
  };

  const getCardsForProvider = async (providerId: string): Promise<CardSummary[]> => {
    const cards = await getCardsForWorkspace();
    return cards.filter((card) => card.allowed_provider_ids.includes(providerId));
  };

  const getConnectedProviders = async (): Promise<UserProviderDetails[]> => {
    const workspace = activeWorkspace;
    if (!workspace) return [];
    return loadList(
      "connectedProviders",
      () => providerService.list(workspace.workspace_id),
      (provider) => provider.provider_id,
    );
  };

  const getCardById = async (cardId: string): Promise<CardSummary> => {
    const array = getArray<CardSummary>("cards");
    const existing = array.items.find((item) => item.card_id === cardId);
    if (existing && Date.now() - existing.lastFetched < TTL.cards) {
      return existing;
    }
    return runPool(`cards:item:${cardId}`, async (isCurrent) => {
      const data = await cardService.get(cardId);
      if (isCurrent() && activeWorkspace?.workspace_id === data.workspace_id) {
        upsertMany("cards", [data], (item) => item.card_id);
      }
      return data;
    });
  };

  const getProviderById = async (providerId: string): Promise<UserProviderDetails> => {
    const array = getArray<UserProviderDetails>("connectedProviders");
    const existing = array.items.find((item) => item.provider_id === providerId);
    if (existing && Date.now() - existing.lastFetched < TTL.connectedProviders) {
      return existing;
    }
    return runPool(`connectedProviders:item:${providerId}`, async (isCurrent) => {
      const data = await providerService.get(providerId);
      if (isCurrent() && activeWorkspace?.workspace_id === data.workspace_id) {
        upsertMany("connectedProviders", [data], (item) => item.provider_id);
      }
      return data;
    });
  };

  const getUserById = (userId: string): User | null =>
    getArray<Member>("members").items.find(
      (item) => item.user.user_id === userId,
    )?.user ?? null;

  const getModelById = (modelId: string): Promise<Model> =>
    loadItem(
      "models",
      modelId,
      (model) => model.model_id,
      () => providerService.getModel(modelId),
    );

  const getInbox = async (workspaceId?: string): Promise<InboxItem[]> => {
    const targetWorkspaceId = workspaceId ?? activeWorkspace?.workspace_id;
    if (!targetWorkspaceId) return [];
    return loadList(
      "inbox",
      async () => {
        const result = await inboxService.list({
          workspaceId: targetWorkspaceId,
          limit: 20,
          offset: 0,
        });
        return [...result.user, ...result.workspace];
      },
      (item) => item.inbox_id,
    );
  };

  const getMembers = async (workspaceId: string): Promise<Member[]> =>
    loadList(
      "members",
      async () => {
        const details = await workspaceService.members(workspaceId);
        return details.map((member) => ({ user: member.user, role: member.role }));
      },
      (member) => member.user.user_id,
    );

  const upsertCard = (card: CardSummary | CardSummary[]) =>
    upsertMany("cards", Array.isArray(card) ? card : [card], (item) => item.card_id);

  const upsertProvider = (provider: UserProviderDetails | UserProviderDetails[]) =>
    upsertMany(
      "connectedProviders",
      Array.isArray(provider) ? provider : [provider],
      (item) => item.provider_id,
    );

  const upsertModel = (model: Model | Model[]) =>
    upsertMany("models", Array.isArray(model) ? model : [model], (item) => item.model_id);

  const upsertInbox = (item: InboxItem | InboxItem[]) =>
    upsertMany("inbox", Array.isArray(item) ? item : [item], (entry) => entry.inbox_id);

  const upsertMember = (member: Member | Member[]) =>
    upsertMany(
      "members",
      Array.isArray(member) ? member : [member],
      (item) => item.user.user_id,
    );

  const removeCard = (cardId: string) =>
    removeFromArray<CardSummary>("cards", cardId, (item) => item.card_id);

  const removeProvider = (providerId: string) =>
    removeFromArray<UserProviderDetails>(
      "connectedProviders",
      providerId,
      (item) => item.provider_id,
    );

  const removeModel = (modelId: string) =>
    removeFromArray<Model>("models", modelId, (item) => item.model_id);

  const removeMember = (userId: string) =>
    removeFromArray<Member>("members", userId, (item) => item.user.user_id);

  const clearWorkspaceCache = () => {
    cacheVersionRef.current += 1;
    cacheRef.current = createCache();
    inFlightRef.current.clear();
    rerender();
  };

  const setCurrentUser = (next: CurrentUser | null) => {
    setCurrentUserState(next);
    if (!next) return;
    const existingRole = getArray<Member>("members").items.find(
      (item) => item.user.user_id === next.user.user_id,
    )?.role;
    const role =
      existingRole ??
      next.membership.find((entry) => entry.workspaceId === activeWorkspace?.workspace_id)
        ?.role ??
      null;
    upsertMember({ user: next.user, role });
  };

  const logout = async () => {
    await signOut();
    router.push("/login");
  };

  const setActiveWorkspace = (workspaceId: string) => {
    const workspace = availableWorkspaces.find((item) => item.workspace_id === workspaceId);
    if (!workspace) return;
    clearWorkspaceCache();
    setActiveWorkspaceState(workspace);
    if (currentUser) {
      const role =
        currentUser.membership.find((entry) => entry.workspaceId === workspaceId)?.role ??
        null;
      upsertMember({ user: currentUser.user, role });
    }
    void workspaceService
      .setActive(workspaceId)
      .then(() => {
        router.refresh();
      })
      .catch((err) => {
        console.error(err);
      });
  };

  const setWorkspaceData = (
    activeWorkspace: Workspace | null,
    availableWorkspaces: Workspace[],
  ) => {
    setActiveWorkspaceState(activeWorkspace);
    setAvailableWorkspacesState(availableWorkspaces);
  };

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let active = true;
    void bootstrapService
      .get()
      .then((bootstrap) => {
        if (!active) return;
        setActiveWorkspaceState(bootstrap.active_workspace);
        setAvailableWorkspacesState(bootstrap.available_workspaces);
        setCurrentUserState({
          user: bootstrap.user,
          membership: bootstrap.membership,
        });
        const role =
          bootstrap.membership.find(
            (entry) => entry.workspaceId === bootstrap.active_workspace?.workspace_id,
          )?.role ?? null;
        upsertMember({ user: bootstrap.user, role });
      })
      .catch((err) => {
        if (active) console.error(err);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn]);

  return (
    <DashboardContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        logout,
        activeWorkspace,
        availableWorkspaces,
        setActiveWorkspace,
        setWorkspaceData,
        clearWorkspaceCache,
        cards: cacheRef.current.cards,
        connectedProviders: cacheRef.current.connectedProviders,
        models: cacheRef.current.models,
        inbox: cacheRef.current.inbox,
        members: cacheRef.current.members,

        getCardsForWorkspace,
        getCardsForProvider,
        getConnectedProviders,
        getCardById,
        getProviderById,
        getUserById,
        getModelById,
        getInbox,
        getMembers,

        upsertCard,
        upsertProvider,
        upsertModel,
        upsertInbox,
        upsertMember,

        removeCard,
        removeProvider,
        removeModel,
        removeMember,
        cardsLoading: isLoading("cards"),
        connectedProvidersLoading: isLoading("connectedProviders"),
        modelsLoading: isLoading("models"),
        inboxLoading: isLoading("inbox"),
        membersLoading: isLoading("members"),
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error("useDashboard must be used within a DashboardProvider");
  }
  return ctx;
}
