"use client";

import { Skill } from "hero-next/chat";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { SkillsLoader } from "./skills";
import { noopTokenStore, TokenStore } from "./token";

export type DeviceType = "web" | "desktop";

export type Fetch = typeof fetch;

// RavenPlatform defines all the interfaces that need different implementations depending on the device type.
export interface RavenPlatform {
  device: DeviceType;
  skillsLoader: SkillsLoader;
  // Persists the auth token. Different devices store it in different places (cookie, system keychain, ...).
  tokenStore: TokenStore;
  // Declares the base url using in fetch requests.
  baseUrl: string;
  // Builds the in-app path of a conversation. Static export (desktop) cannot enumerate dynamic segments
  // (ex: /[slug]).
  conversationRouter: (id: string) => string;
  // Calls the listener each time the api server rejects the session (a 401) and the token is cleared; returns
  // the unsubscribe. The platform cannot update the auth state itself (it would import useAuth, which imports
  // the platform), so the auth ui subscribes.
  subscribeUnauthorized: (listener: () => void) => () => void;
  // Fetches from the api server with the auth of the session. Derived from the token the provider keeps: web
  // keeps the token in an HttpOnly cookie (`get` returns null), so it is a plain fetch there, while desktop
  // has no cookie and sends the token as a bearer header.
  fetch: Fetch;
}

/** Fetches a path of the api server (ex: `/api/v1/media`) with the auth of the session; see `useFetch`. */
export type ApiFetch = (path: string, init?: RequestInit) => Promise<Response>;

/** The token of a store, cached in memory by `createTokenCache`. */
export interface TokenCache {
  store: TokenStore;
  // Changes on each login and logout, so a request can tell whether the session it was sent with is still the
  // current one.
  generation: () => number;
}

/**
 * Caches the token of the store in memory, so it is read from the store (ex: the system keychain) once rather
 * than on every request. Login and logout go through the returned store (useAuth reads it from the platform),
 * so the cache follows them: they drop the cached token and the next read loads it from the store again.
 */
export function createTokenCache(store: TokenStore): TokenCache {
  // A promise, so the requests sent before the first read finishes wait for it instead of going out unauthed.
  let token: Promise<string | null> | undefined;
  let generation = 0;

  // Dropped before the store is written too, so no request is sent with the old session while it is replaced.
  const replace = async (write: () => Promise<void>) => {
    generation++;
    token = undefined;
    await write();
    token = undefined;
  };

  return {
    store: {
      get: () => (token ??= store.get().catch(() => null)),
      set: (value, expiresAt) => replace(() => store.set(value, expiresAt)),
      clear: () => replace(() => store.clear()),
    },
    generation: () => generation,
  };
}

/**
 * A fetch that adds the bearer token, when there is one, to each request. A 401 means the session is no longer
 * valid (ex: the token expired while the app stayed open): the token is cleared and `onUnauthorized` is called.
 * Only for the session the request was sent with, so a late 401 of a request sent before a login does not
 * clear the new session; the clear starts a new session too, so the other requests rejected along with this one
 * clear it once.
 */
export function createAuthFetch(cache: TokenCache, onUnauthorized: () => void): Fetch {
  // Cast: with @types/node, `typeof fetch` also has an overload taking the node `RequestInfo`, which a single
  // signature cannot spell; both reach the same global fetch.
  const authFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const generation = cache.generation();
    const token = await cache.store.get();
    let response: Response;
    if (token) {
      const headers = new Headers(init?.headers);
      if (!headers.has("Authorization")) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      response = await fetch(input, { ...init, headers });
    } else {
      // Web: the session is the HttpOnly cookie, the browser attaches it.
      response = await fetch(input, init);
    }

    if (response.status === 401 && cache.generation() === generation) {
      void cache.store
        .clear()
        .catch(() => {})
        .then(onUnauthorized);
    }
    return response;
  };
  return authFetch as Fetch;
}

const noopLoader: SkillsLoader = {
  loadSkills: async () => [],
};

const defaultContext: RavenPlatform = {
  device: "web",
  skillsLoader: noopLoader,
  tokenStore: noopTokenStore,
  // We will use next.js api routers, so base url should be empty.
  baseUrl: "",
  conversationRouter: (id) => `/${id}`,
  // Wrapped, as calling the global fetch as a method of another object throws "Illegal invocation".
  fetch: ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init)) as Fetch,
  subscribeUnauthorized: () => () => {},
};

const RavenPlatformContext = createContext<RavenPlatform>(defaultContext);

export const useRavenPlatform = () => useContext(RavenPlatformContext);

/** The fetch of the api server: resolves the path against `baseUrl` and sends the auth of the session. */
export function useFetch(): ApiFetch {
  const { baseUrl, fetch } = useRavenPlatform();
  return useCallback((path, init) => fetch(`${baseUrl}${path}`, init), [baseUrl, fetch]);
}

export function RavenPlatformProvider({
  children,
  value,
}: {
  children: React.ReactNode;
  value?: Partial<RavenPlatform>;
}) {
  // Keyed by the store only: the cached token must outlive a new `value` object (ex: an inline literal).
  const store = value?.tokenStore ?? defaultContext.tokenStore;
  const session = useMemo(() => {
    const cache = createTokenCache(store);
    const listeners = new Set<() => void>();
    const subscribeUnauthorized = (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    };
    const authFetch = createAuthFetch(cache, () => listeners.forEach((listener) => listener()));
    return { tokenStore: cache.store, authFetch, subscribeUnauthorized };
  }, [store]);
  const platform = useMemo(
    () => ({
      ...defaultContext,
      ...value,
      tokenStore: session.tokenStore,
      subscribeUnauthorized: session.subscribeUnauthorized,
      fetch: value?.fetch ?? session.authFetch,
    }),
    [value, session],
  );

  return <RavenPlatformContext.Provider value={platform}>{children}</RavenPlatformContext.Provider>;
}

export function useLoadSkills() {
  const { skillsLoader } = useRavenPlatform();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const loadSkills = useCallback(async () => {
    setLoading(true);
    try {
      const skills = await skillsLoader.loadSkills();
      setSkills(skills);
    } finally {
      setLoading(false);
    }
  }, [skillsLoader]);

  return { skills, loadSkills, loading };
}
