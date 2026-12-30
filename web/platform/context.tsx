"use client";

import { RavenPlatformProvider } from "base-ui/platform";

import { cookieTokenStore } from "./token";

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  return (
    <RavenPlatformProvider
      value={{
        tokenStore: cookieTokenStore,
      }}
    >
      {children}
    </RavenPlatformProvider>
  );
}
