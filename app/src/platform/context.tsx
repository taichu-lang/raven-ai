"use client";

import { RavenPlatformProvider } from "base-ui/platform";

import { localSkillsLoader } from "./skills";
import { keychainTokenStore } from "./token";

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  return (
    <RavenPlatformProvider
      value={{
        // Inlined at build time from .env.development / .env.production.
        baseUrl: process.env.NEXT_PUBLIC_SERVER_URL!,
        device: "desktop",
        skillsLoader: localSkillsLoader,
        tokenStore: keychainTokenStore,
        // Dynamic routing does not support in tauri app, as `output` is `export`. Use static routing.
        conversationRouter: (id) => `/chat?id=${id}`,
      }}
    >
      {children}
    </RavenPlatformProvider>
  );
}
