"use client";

import { Skill } from "hero-next/chat";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { SkillsLoader } from "./skills";
import { noopTokenStore, TokenStore } from "./token";

export type DeviceType = "web" | "desktop";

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
};

const RavenPlatformContext = createContext<RavenPlatform>(defaultContext);

export const useRavenPlatform = () => useContext(RavenPlatformContext);

export function RavenPlatformProvider({
  children,
  value,
}: {
  children: React.ReactNode;
  value?: Partial<RavenPlatform>;
}) {
  const platform = useMemo(() => ({ ...defaultContext, ...value }), [value]);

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
